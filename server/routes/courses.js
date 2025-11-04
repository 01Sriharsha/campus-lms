import express from "express";
import { authenticateToken } from "../middleware/auth.js";
import { Course } from "../models/Course.js";
import { User } from "../models/User.js"; // Assuming you have a User model for student data
import { v4 as uuidv4 } from 'uuid';
import { generateAssignmentQuestions } from "../services/GeminiService.js";

const router = express.Router();

// Helper functions for answer evaluation
const compareAnswers = (studentAnswer, correctAnswer, type = 'exact') => {
  if (!studentAnswer || !correctAnswer) return false;

  const normalize = (str) => str.trim().toLowerCase();
  
  if (type === 'exact') {
    return normalize(studentAnswer) === normalize(correctAnswer);
  } else if (type === 'fuzzy') {
    // Fuzzy matching for fill-in-blanks (allows some typos)
    const s = normalize(studentAnswer);
    const c = normalize(correctAnswer);
    
    // Calculate similarity (Levenshtein-like)
    if (s === c) return true;
    if (s.includes(c) || c.includes(s)) return true;
    
    // Allow up to 2 character difference for short answers
    const diff = Math.abs(s.length - c.length);
    if (diff <= 2 && s.length > 3) {
      return true;
    }
    
    return false;
  }
  
  return false;
};

const evaluateAnswer = (question, studentAnswer) => {
  let isCorrect = false;
  let pointsEarned = 0;
  const maxPoints = question.points || 10;

  if (question.type === 'mcq') {
    // For MCQ, check if answer matches any correct answer
    const correctAnswers = question.correctAnswers || [question.correctAnswer];
    isCorrect = correctAnswers.includes(studentAnswer);
  } else if (question.type === 'fill-blank') {
    // For fill-in-blanks, use fuzzy matching
    isCorrect = compareAnswers(studentAnswer, question.correctAnswer, 'fuzzy');
  } else if (question.type === 'essay') {
    // Essay answers are not auto-evaluated (returns null for manual review)
    return {
      isCorrect: null,
      pointsEarned: 0,
      needsManualReview: true
    };
  }

  pointsEarned = isCorrect ? maxPoints : 0;

  return {
    isCorrect,
    pointsEarned,
    needsManualReview: false
  };
};

// Get all courses
router.get("/", authenticateToken, async (req, res) => {
  try {
    let userCourses = [];

    if (req.user.role === "teacher") {
      userCourses = await Course.find({ teacherId: req.user._id });
    } else if (req.user.role === "student") {
      userCourses = await Course.find({ students: req.user._id });
    }

    res.json(userCourses);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch courses" });
  }
});

// Create course (teachers only)
router.post("/", authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== "teacher") {
      return res
        .status(403)
        .json({ error: "Only teachers can create courses" });
    }

    const { title, description } = req.body;
    const course = new Course({
      title,
      description,
      teacherId: req.user._id,
    });

    await course.save(); // Assuming you have a method to save the course
    res.status(201).json(course);
  } catch (error) {
    res.status(500).json({ error: "Failed to create course" });
  }
});

// Get course by ID
router.get("/:id", authenticateToken, async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ error: "Course not found" });
    }

    // Check if user has access to this course
    const hasAccess =
      (req.user.role === "teacher" && course.teacherId === req.user._id) ||
      (req.user.role === "student" && course.students.includes(req.user._id));

    if (!hasAccess) {
      return res.status(403).json({ error: "Access denied" });
    }

    res.json(course);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch course" });
  }
});
//submit assignments
router.post(
  "/submit/:id",
  authenticateToken,
  async (req, res) => {
    try {
      const assignmentId=req.params.id;
      const id=req.user._id;
      let user=await User.findOne({_id:id});
      user.achievements.map((e)=>{
        if(e.assignmentId===assignmentId){
          e.status="complete"
          user.learningRate=Math.min(100,user.learningRate+1);
        }
      })

      user.markModified('achievements'); 
      await user.save();
      res.json({ message: "Assignment submitted successfully"});
    } catch (error) {
      console.error("Submit assignment error:", error);
      res.status(500).json({ error: "Failed to submit assignment" });
    }
  }
);

router.post("/:id/add-student", authenticateToken, async (req, res) => {
  try {
    const courseId = req.params.id;
    const { studentId } = req.body;

    // Only teachers can add students
    const course = await Course.findById(courseId);
    if (!course) return res.status(404).json({ error: "Course not found" });

    if (course.teacherId.toString() !== req.user._id.toString())
      return res
        .status(403)
        .json({ error: "Only the course teacher can add students" });

    if (!course.students.includes(studentId)) {
      course.students.push(studentId);
      await course.save();
      let x = await User.findById(studentId);
      x.courses.push(courseId);
      await x.save(); // Assuming you have a User model to update the student's courses

      let y = await User.findById(course.teacherId);
      y.students.push(studentId);
      await y.save(); // Update the teacher's students list
    }


    res.json({ message: "Student added successfully", course });
  } catch (error) {
    console.error("Error adding student:", error);
    res.status(500).json({ error: "Failed to add student" });
  }
});

// Add assignment to course
router.post("/:id/add-assignment", authenticateToken, async (req, res) => {
  try {
    const courseId = req.params.id;
    const { title, description, dueDate, points } = req.body;
    const id = uuidv4();

    const course = await Course.findById(courseId);
    if (!course) return res.status(404).json({ error: "Course not found" });

    if (course.teacherId.toString() !== req.user._id.toString())
      return res
        .status(403)
        .json({ error: "Only the course teacher can add assignments" });

    const newAssignment = {
      id,
      title,
      description,
      dueDate,
      points,
    };

    course.assignments.push(newAssignment);
    await course.save();

    let x = await User.find({ _id: { $in: course.students } });
    console.log(x);
    let y = await Course.find({_id:courseId});
    if (!y){
      throw new Error("Course invalid");
    }

    x.forEach((student) => {
      student.achievements.push({
        title:title,
        subject:y.subject,
        assignmentId:id,
        description:description,
        dueDate:dueDate,
        status: "pending",
        attempts: 1,
      });
      student.save();
    });

    res.json({ message: "Assignment added successfully", course });
  } catch (error) {
    console.error("Error adding assignment:", error);
    res.status(500).json({ error: "Failed to add assignment" });
  }
});

// Generate assignment with AI (Gemini)
router.post("/:id/generate-assignment", authenticateToken, async (req, res) => {
  try {
    const courseId = req.params.id;
    const { title, description, dueDate, points, type, topic, difficulty, numberOfQuestions } = req.body;

    // Validate required fields
    if (!title || !type || !topic || !numberOfQuestions) {
      return res.status(400).json({ 
        error: "Missing required fields: title, type, topic, numberOfQuestions" 
      });
    }

    // Validate title length
    if (title.length > 200) {
      return res.status(400).json({ 
        error: "Title must be less than 200 characters" 
      });
    }

    // Validate description length
    if (description && description.length > 2000) {
      return res.status(400).json({ 
        error: "Description must be less than 2000 characters" 
      });
    }

    // Validate topic length
    if (topic.length < 3 || topic.length > 500) {
      return res.status(400).json({ 
        error: "Topic must be between 3 and 500 characters" 
      });
    }

    // Validate assignment type
    const validTypes = ['quiz', 'fill-in-blanks', 'essay', 'mcq'];
    if (!validTypes.includes(type)) {
      return res.status(400).json({ 
        error: "Invalid assignment type. Must be: quiz, fill-in-blanks, essay, or mcq" 
      });
    }

    // Validate difficulty
    const validDifficulties = ['easy', 'medium', 'hard'];
    if (difficulty && !validDifficulties.includes(difficulty)) {
      return res.status(400).json({ 
        error: "Invalid difficulty. Must be: easy, medium, or hard" 
      });
    }

    // Validate number of questions
    const numQuestions = parseInt(numberOfQuestions);
    if (isNaN(numQuestions) || numQuestions < 1 || numQuestions > 50) {
      return res.status(400).json({ 
        error: "Number of questions must be between 1 and 50" 
      });
    }

    // Validate points
    if (points && (isNaN(points) || points < 1 || points > 1000)) {
      return res.status(400).json({ 
        error: "Points must be between 1 and 1000" 
      });
    }

    // Validate due date if provided
    if (dueDate && new Date(dueDate) < new Date()) {
      return res.status(400).json({ 
        error: "Due date must be in the future" 
      });
    }

    // Verify teacher owns the course
    const course = await Course.findById(courseId);
    if (!course) return res.status(404).json({ error: "Course not found" });

    if (course.teacherId.toString() !== req.user._id.toString())
      return res
        .status(403)
        .json({ error: "Only the course teacher can create assignments" });

    // Check if Gemini API key is available
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ 
        error: "AI service is currently unavailable. Please try again later." 
      });
    }

    // Generate questions using Gemini
    let generatedData;
    try {
      generatedData = await generateAssignmentQuestions(process.env.GEMINI_API_KEY, {
        topic,
        type,
        difficulty: difficulty || 'medium',
        numberOfQuestions: parseInt(numberOfQuestions)
      });

      if (!generatedData || !generatedData.questions || generatedData.questions.length === 0) {
        return res.status(500).json({ 
          error: "Failed to generate assignment questions. Please try again." 
        });
      }
    } catch (geminiError) {
      console.error("Gemini API Error:", geminiError);
      
      if (geminiError.message.includes('API')) {
        return res.status(503).json({ 
          error: "AI service is temporarily unavailable. Please try again in a moment." 
        });
      } else if (geminiError.message.includes('timeout')) {
        return res.status(504).json({ 
          error: "Request timed out. Please try again with fewer questions." 
        });
      } else {
        return res.status(500).json({ 
          error: "Failed to generate assignment questions: " + geminiError.message 
        });
      }
    }

    // Create assignment with generated questions
    const assignmentId = uuidv4();
    const questions = generatedData.questions.map((q, index) => ({
      id: uuidv4(),
      question: q.question,
      type: type === 'essay' ? 'essay' : type === 'fill-in-blanks' ? 'fill-blank' : 'mcq',
      options: q.options || [],
      correctAnswer: q.correctAnswer || null,
      correctAnswers: q.correctAnswers || (q.correctAnswer ? [q.correctAnswer] : []),
      explanation: q.explanation || '',
      keyPoints: q.keyPoints || [],
      guidance: q.guidance || '',
      points: Math.floor(points / numberOfQuestions) || 10
    }));

    const newAssignment = {
      id: assignmentId,
      title,
      description,
      dueDate,
      points: parseInt(points) || 100,
      type,
      topic,
      difficulty: difficulty || 'medium',
      questions,
      totalQuestions: numberOfQuestions,
      generatedAt: new Date(),
      generatedBy: 'gemini',
      submissions: []
    };

    course.assignments.push(newAssignment);
    await course.save();

    // Create achievements for all students
    const students = await User.find({ _id: { $in: course.students } });
    for (let student of students) {
      student.achievements.push({
        title,
        subject: topic,
        assignmentId,
        description: `${type.charAt(0).toUpperCase() + type.slice(1)} Assignment: ${topic}`,
        dueDate,
        points,
        status: "pending",
        type: type,
        difficulty: difficulty || 'medium'
      });
      await student.save();
    }

    res.json({ 
      message: "Assignment generated and added successfully", 
      course,
      assignment: newAssignment
    });
  } catch (error) {
    console.error("Error generating assignment:", error);
    res.status(500).json({ error: `Failed to generate assignment: ${error.message}` });
  }
});

// Submit assignment answers
router.post("/:courseId/assignments/:assignmentId/submit", authenticateToken, async (req, res) => {
  try {
    const { courseId, assignmentId } = req.params;
    const { answers } = req.body;
    const studentId = req.user._id;

    // Validate input
    if (!answers || !Array.isArray(answers)) {
      return res.status(400).json({ error: "Invalid answers format. Expected array of answers." });
    }

    if (answers.length === 0) {
      return res.status(400).json({ error: "At least one answer is required." });
    }

    // Validate answer structure
    for (let i = 0; i < answers.length; i++) {
      if (!answers[i].questionId || !('studentAnswer' in answers[i])) {
        return res.status(400).json({ 
          error: `Invalid answer at position ${i+1}. Each answer must have questionId and studentAnswer.` 
        });
      }

      if (typeof answers[i].studentAnswer !== 'string' && !Array.isArray(answers[i].studentAnswer)) {
        return res.status(400).json({ 
          error: `Invalid studentAnswer type at position ${i+1}. Must be string or array.` 
        });
      }
    }

    const course = await Course.findById(courseId);
    if (!course) return res.status(404).json({ error: "Course not found" });

    // Find the assignment
    const assignment = course.assignments.find(a => a.id === assignmentId);
    if (!assignment) return res.status(404).json({ error: "Assignment not found" });

    // Check if student is in the course
    if (!course.students.includes(studentId)) {
      return res.status(403).json({ error: "You are not enrolled in this course" });
    }

    // Validate answer count matches question count
    if (answers.length !== assignment.questions.length) {
      return res.status(400).json({ 
        error: `Expected ${assignment.questions.length} answers, but got ${answers.length}` 
      });
    }

    // Check for duplicate submissions (prevent re-submission within 1 minute)
    const existingSubmission = assignment.submissions.find(s => 
      s.studentId.toString() === studentId.toString()
    );

    if (existingSubmission && existingSubmission.submittedAt) {
      const timeDiff = new Date().getTime() - new Date(existingSubmission.submittedAt).getTime();
      if (timeDiff < 60000) { // Less than 1 minute
        return res.status(429).json({ 
          error: "Please wait a moment before submitting again." 
        });
      }
    }

    // Evaluate answers
    let totalScore = 0;
    let totalPoints = 0;
    let hasEssay = false;
    const evaluatedAnswers = [];

    assignment.questions.forEach((question, idx) => {
      const studentAnswer = answers[idx]?.studentAnswer || '';
      const evaluation = evaluateAnswer(question, studentAnswer);

      totalPoints += question.points || 10;

      if (evaluation.needsManualReview) {
        hasEssay = true;
      } else {
        totalScore += evaluation.pointsEarned;
      }

      evaluatedAnswers.push({
        questionId: question.id,
        studentAnswer,
        isCorrect: evaluation.isCorrect,
        pointsEarned: evaluation.isCorrect ? (question.points || 10) : 0
      });
    });

    const scorePercentage = Math.round((totalScore / totalPoints) * 100);
    const status = hasEssay ? 'submitted' : 'evaluated';

    // Create submission record
    const submission = {
      studentId,
      answers: evaluatedAnswers,
      score: totalScore,
      totalPoints,
      percentage: scorePercentage,
      submittedAt: new Date(),
      evaluatedAt: hasEssay ? null : new Date(),
      status
    };

    // Remove existing submission from this student if any
    assignment.submissions = assignment.submissions.filter(s => 
      s.studentId.toString() !== studentId.toString()
    );

    // Add new submission
    assignment.submissions.push(submission);
    await course.save();

    // Update user's achievement
    const student = await User.findById(studentId);
    if (student) {
      const achievementIndex = student.achievements.findIndex(
        a => a.assignmentId === assignmentId
      );
      
      if (achievementIndex !== -1) {
        student.achievements[achievementIndex] = {
          ...student.achievements[achievementIndex],
          status: status,
          submittedAt: new Date(),
          score: totalScore,
          percentage: scorePercentage
        };
        
        // Update learning rate based on score
        if (!hasEssay && scorePercentage >= 80) {
          student.learningRate = Math.min(100, student.learningRate + 2);
        } else if (!hasEssay && scorePercentage >= 60) {
          student.learningRate = Math.min(100, student.learningRate + 1);
        }
      }

      student.markModified('achievements');
      await student.save();
    }

    res.json({
      message: "Assignment submitted successfully",
      submission,
      hasEssay: hasEssay ? "Your essay answers will be reviewed by the teacher" : null
    });
  } catch (error) {
    console.error("Error submitting assignment:", error);
    res.status(500).json({ error: `Failed to submit assignment: ${error.message}` });
  }
});

// Remove student from course
router.post("/:id/remove-student", authenticateToken, async (req, res) => {
  try {
    const courseId = req.params.id;
    const { studentId } = req.body;

    const course = await Course.findById(courseId);
    if (!course) return res.status(404).json({ error: "Course not found" });

    // Only teachers can remove students
    if (course.teacherId.toString() !== req.user._id.toString())
      return res
        .status(403)
        .json({ error: "Only the course teacher can remove students" });

    // Remove student from course
    course.students = course.students.filter(s => s.toString() !== studentId);
    await course.save();

    // Remove course from student
    const student = await User.findById(studentId);
    if (student) {
      student.courses = student.courses.filter(c => c.toString() !== courseId);
      // Remove achievements for this course
      student.achievements = student.achievements.filter(a => a.assignmentId && !course.assignments.some(ca => ca.id === a.assignmentId));
      await student.save();
    }

    // Remove student from teacher's students list
    const teacher = await User.findById(course.teacherId);
    if (teacher) {
      teacher.students = teacher.students.filter(s => s.toString() !== studentId);
      await teacher.save();
    }

    res.json({ message: "Student removed successfully", course });
  } catch (error) {
    console.error("Error removing student:", error);
    res.status(500).json({ error: "Failed to remove student" });
  }
});

// Update course
router.put("/:id", authenticateToken, async (req, res) => {
  try {
    const courseId = req.params.id;
    const { title, description } = req.body;

    const course = await Course.findById(courseId);
    if (!course) return res.status(404).json({ error: "Course not found" });

    // Only teachers can update courses
    if (course.teacherId.toString() !== req.user._id.toString())
      return res
        .status(403)
        .json({ error: "Only the course teacher can update this course" });

    if (title) course.title = title;
    if (description) course.description = description;

    await course.save();
    res.json({ message: "Course updated successfully", course });
  } catch (error) {
    console.error("Error updating course:", error);
    res.status(500).json({ error: "Failed to update course" });
  }
});

// Get assignment details with questions and answers (for teachers and students)
router.get("/:courseId/assignments/:assignmentId", authenticateToken, async (req, res) => {
  try {
    const { courseId, assignmentId } = req.params;
    const userId = req.user._id;

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ error: "Course not found" });
    }

    // Check access permissions
    const isCourseTeacher = course.teacherId.toString() === userId.toString();
    const isStudent = course.students.includes(userId);

    if (!isCourseTeacher && !isStudent) {
      return res.status(403).json({ error: "Access denied" });
    }

    const assignment = course.assignments.find(a => a.id === assignmentId);
    if (!assignment) {
      return res.status(404).json({ error: "Assignment not found" });
    }

    // Prepare response
    const response = {
      id: assignment.id,
      title: assignment.title,
      description: assignment.description,
      dueDate: assignment.dueDate,
      points: assignment.points,
      type: assignment.type,
      topic: assignment.topic,
      difficulty: assignment.difficulty,
      totalQuestions: assignment.totalQuestions,
      generatedAt: assignment.generatedAt,
      questions: assignment.questions.map(q => ({
        id: q.id,
        question: q.question,
        type: q.type,
        options: q.options || [],
        points: q.points || 10,
        // Only include answers for teachers
        ...(isCourseTeacher && {
          correctAnswer: q.correctAnswer,
          correctAnswers: q.correctAnswers,
          explanation: q.explanation,
          keyPoints: q.keyPoints,
          guidance: q.guidance
        })
      })),
      // Only include submissions for teachers
      ...(isCourseTeacher && {
        submissions: assignment.submissions.map(s => ({
          studentId: s.studentId,
          answers: s.answers,
          score: s.score,
          totalPoints: s.totalPoints,
          percentage: s.percentage,
          submittedAt: s.submittedAt,
          evaluatedAt: s.evaluatedAt,
          status: s.status
        }))
      }),
      // Only include student's own submission for students
      ...(isStudent && {
        studentSubmission: assignment.submissions.find(s => s.studentId.toString() === userId.toString())
      })
    };

    res.json(response);
  } catch (error) {
    console.error("Error fetching assignment details:", error);
    res.status(500).json({ error: "Failed to fetch assignment details" });
  }
});

// Get all assignments for a course (for students to see the list)
router.get("/:courseId/assignments", authenticateToken, async (req, res) => {
  try {
    const { courseId } = req.params;
    const userId = req.user._id;

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ error: "Course not found" });
    }

    // Check if user has access to this course
    const isCourseTeacher = course.teacherId.toString() === userId.toString();
    const isStudent = course.students.includes(userId);

    if (!isCourseTeacher && !isStudent) {
      return res.status(403).json({ error: "Access denied" });
    }

    const assignments = course.assignments.map(a => {
      const response = {
        id: a.id,
        title: a.title,
        description: a.description,
        dueDate: a.dueDate,
        points: a.points,
        type: a.type,
        topic: a.topic,
        difficulty: a.difficulty,
        totalQuestions: a.totalQuestions,
        generatedAt: a.generatedAt
      };

      // For students, include their submission status
      if (isStudent) {
        const studentSubmission = a.submissions.find(s => s.studentId.toString() === userId.toString());
        response.submissionStatus = studentSubmission ? studentSubmission.status : "pending";
        response.studentScore = studentSubmission ? studentSubmission.percentage : null;
      }

      // For teachers, include submission count
      if (isCourseTeacher) {
        response.submissionCount = a.submissions.length;
        response.totalStudents = course.students.length;
      }

      return response;
    });

    res.json(assignments);
  } catch (error) {
    console.error("Error fetching assignments:", error);
    res.status(500).json({ error: "Failed to fetch assignments" });
  }
});

// Delete assignment from course (must come before delete /:id to be matched first)
router.delete("/:courseId/assignment/:assignmentId", authenticateToken, async (req, res) => {
  try {
    const { courseId, assignmentId } = req.params;

    const course = await Course.findById(courseId);
    if (!course) return res.status(404).json({ error: "Course not found" });

    // Only teachers can delete assignments
    if (course.teacherId.toString() !== req.user._id.toString())
      return res
        .status(403)
        .json({ error: "Only the course teacher can delete assignments" });

    // Remove assignment from course
    course.assignments = course.assignments.filter(a => a.id !== assignmentId);
    await course.save();

    // Remove assignment from all students' achievements
    const students = await User.find({ _id: { $in: course.students } });
    for (let student of students) {
      student.achievements = student.achievements.filter(a => a.assignmentId !== assignmentId);
      await student.save();
    }

    res.json({ message: "Assignment deleted successfully", course });
  } catch (error) {
    console.error("Error deleting assignment:", error);
    res.status(500).json({ error: "Failed to delete assignment" });
  }
});

// Delete course
router.delete("/:id", authenticateToken, async (req, res) => {
  try {
    const courseId = req.params.id;

    const course = await Course.findById(courseId);
    if (!course) return res.status(404).json({ error: "Course not found" });

    // Only teachers can delete courses
    if (course.teacherId.toString() !== req.user._id.toString())
      return res
        .status(403)
        .json({ error: "Only the course teacher can delete this course" });

    // Remove course from all students
    const students = await User.find({ _id: { $in: course.students } });
    for (let student of students) {
      student.courses = student.courses.filter(c => c.toString() !== courseId);
      // Remove all achievements related to this course's assignments
      student.achievements = student.achievements.filter(a => 
        !course.assignments.some(ca => ca.id === a.assignmentId)
      );
      await student.save();
    }

    // Remove course from teacher's courses
    const teacher = await User.findById(course.teacherId);
    if (teacher) {
      teacher.students = teacher.students.filter(s => !course.students.includes(s));
      await teacher.save();
    }

    // Delete the course
    await Course.findByIdAndDelete(courseId);

    res.json({ message: "Course deleted successfully" });
  } catch (error) {
    console.error("Error deleting course:", error);
    res.status(500).json({ error: "Failed to delete course" });
  }
});

export default router;
