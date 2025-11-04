import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  BookOpen, Plus, Trash2, Edit2, Users, FileText, AlertCircle, 
  CheckCircle, Clock, ChevronDown
} from 'lucide-react';
import Card from '../../components/UI/Card';
import Button from '../../components/UI/Button';
import * as API from '../../api/APICalls';

interface Course {
  _id: string;
  title: string;
  description: string;
  students: string[];
  assignments: Assignment[];
  createdAt: string;
}

interface Assignment {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  points: number;
}

interface Student {
  _id: string;
  name: string;
  email: string;
}

type TabType = 'create' | 'manage';

const CourseManagement: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('create');
  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [expandedCourse, setExpandedCourse] = useState<string | null>(null);
  const [editingCourse, setEditingCourse] = useState<string | null>(null);

  // Form states
  const [newCourse, setNewCourse] = useState({
    title: '',
    description: ''
  });

  const [editCourse, setEditCourse] = useState({
    title: '',
    description: ''
  });

  const [assignmentForm, setAssignmentForm] = useState({
    courseId: '',
    title: '',
    description: '',
    dueDate: '',
    points: '',
    type: 'quiz', // 'quiz', 'fill-in-blanks', 'essay', 'mcq'
    topic: '',
    difficulty: 'medium', // 'easy', 'medium', 'hard'
    numberOfQuestions: '5',
    useAI: false // Whether to generate with Gemini
  });

  const [selectedStudent, setSelectedStudent] = useState<{
    courseId: string;
    studentId: string;
  }>({
    courseId: '',
    studentId: ''
  });

  // Fetch courses and students on mount
  useEffect(() => {
    fetchCourses();
    fetchStudents();
  }, []);

  const fetchCourses = async () => {
    try {
      setLoading(true);
      const data = await API.getCourses();
      setCourses(Array.isArray(data) ? data : []);
      setError(null);
    } catch (err) {
      setError('Failed to fetch courses');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchStudents = async () => {
    try {
      const data = await API.getStudents();
      setStudents(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch students:', err);
    }
  };

  const handleCreateCourse = async () => {
    if (!newCourse.title.trim()) {
      setError('Course title is required');
      return;
    }

    try {
      setLoading(true);
      await API.createCourse(newCourse);
      setSuccess('Course created successfully!');
      setNewCourse({ title: '', description: '' });
      setError(null);
      setTimeout(() => setSuccess(null), 3000);
      await fetchCourses();
      setActiveTab('manage');
    } catch (err) {
      setError('Failed to create course');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateCourse = async (courseId: string) => {
    if (!editCourse.title.trim()) {
      setError('Course title is required');
      return;
    }

    try {
      setLoading(true);
      await API.updateCourse(courseId, editCourse);
      setSuccess('Course updated successfully!');
      setEditingCourse(null);
      setEditCourse({ title: '', description: '' });
      setError(null);
      setTimeout(() => setSuccess(null), 3000);
      await fetchCourses();
    } catch (err) {
      setError('Failed to update course');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    if (!window.confirm('Are you sure you want to delete this course?')) return;

    try {
      setLoading(true);
      await API.deleteCourse(courseId);
      setSuccess('Course deleted successfully!');
      setError(null);
      setTimeout(() => setSuccess(null), 3000);
      await fetchCourses();
    } catch (err) {
      setError('Failed to delete course');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddStudent = async (courseId: string) => {
    if (!selectedStudent.studentId || selectedStudent.courseId !== courseId) {
      setError('Please select a student');
      return;
    }

    try {
      setLoading(true);
      await API.addStudentToCourse(courseId, selectedStudent.studentId);
      setSuccess('Student added successfully!');
      setSelectedStudent({ courseId: '', studentId: '' });
      setError(null);
      setTimeout(() => setSuccess(null), 3000);
      await fetchCourses();
    } catch (err) {
      setError('Failed to add student');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddAssignment = async () => {
    if (!assignmentForm.courseId || !assignmentForm.title) {
      setError('Course and assignment title are required');
      return;
    }

    if (assignmentForm.useAI && !assignmentForm.topic) {
      setError('Topic is required for AI-generated assignments');
      return;
    }

    try {
      setLoading(true);
      
      if (assignmentForm.useAI) {
        // Generate assignment with AI
        await API.generateAssignment(assignmentForm.courseId, {
          title: assignmentForm.title,
          description: assignmentForm.description,
          dueDate: assignmentForm.dueDate,
          points: parseInt(assignmentForm.points) || 100,
          type: assignmentForm.type,
          topic: assignmentForm.topic,
          difficulty: assignmentForm.difficulty,
          numberOfQuestions: parseInt(assignmentForm.numberOfQuestions) || 5
        });
        setSuccess('Assignment generated and added successfully!');
      } else {
        // Add manual assignment
        await API.addAssignmentToCourse(assignmentForm.courseId, {
          title: assignmentForm.title,
          description: assignmentForm.description,
          dueDate: assignmentForm.dueDate,
          points: parseInt(assignmentForm.points) || 0,
          type: assignmentForm.type
        });
        setSuccess('Assignment added successfully!');
      }
      
      setAssignmentForm({
        courseId: '',
        title: '',
        description: '',
        dueDate: '',
        points: '',
        type: 'quiz',
        topic: '',
        difficulty: 'medium',
        numberOfQuestions: '5',
        useAI: false
      });
      setError(null);
      setTimeout(() => setSuccess(null), 3000);
      await fetchCourses();
    } catch (err) {
      setError('Failed to add assignment');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAssignment = async (courseId: string, assignmentId: string) => {
    try {
      setLoading(true);
      await API.deleteAssignment(courseId, assignmentId);
      setSuccess('Assignment deleted successfully!');
      setError(null);
      setTimeout(() => setSuccess(null), 3000);
      await fetchCourses();
    } catch (err) {
      setError('Failed to delete assignment');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveStudent = async (courseId: string, studentId: string) => {
    if (!window.confirm('Are you sure you want to remove this student?')) return;

    try {
      setLoading(true);
      await API.removeStudentFromCourse(courseId, studentId);
      setSuccess('Student removed successfully!');
      setError(null);
      setTimeout(() => setSuccess(null), 3000);
      await fetchCourses();
    } catch (err) {
      setError('Failed to remove student');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getAvailableStudents = (_courseId: string, currentStudents: string[]) => {
    return students.filter(s => !currentStudents.includes(s._id));
  };

  const startEditCourse = (course: Course) => {
    setEditingCourse(course._id);
    setEditCourse({
      title: course.title,
      description: course.description
    });
  };

  return (
    <div className="space-y-6 pb-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center md:justify-between"
      >
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center">
            <BookOpen className="w-8 h-8 text-blue-500 mr-3" />
            Course Management
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">Create and manage your courses efficiently</p>
        </div>
      </motion.div>

      {/* Alert Messages */}
      <AnimatePresence>
        {success && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4 flex items-center gap-3"
          >
            <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
            <span className="text-green-800 dark:text-green-200">{success}</span>
          </motion.div>
        )}
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 flex items-center gap-3"
          >
            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
            <span className="text-red-800 dark:text-red-200">{error}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tabs */}
      <div className="flex gap-4 border-b border-gray-200 dark:border-gray-700">
        <button
          onClick={() => setActiveTab('create')}
          className={`px-6 py-3 font-medium transition-colors ${
            activeTab === 'create'
              ? 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-600 dark:border-blue-400'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-300'
          }`}
        >
          <Plus className="inline w-4 h-4 mr-2" />
          Create Course
        </button>
        <button
          onClick={() => setActiveTab('manage')}
          className={`px-6 py-3 font-medium transition-colors ${
            activeTab === 'manage'
              ? 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-600 dark:border-blue-400'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-300'
          }`}
        >
          <BookOpen className="inline w-4 h-4 mr-2" />
          Manage Courses ({courses.length})
        </button>
      </div>

      {/* Create Course Tab */}
      <AnimatePresence>
        {activeTab === 'create' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="space-y-6"
          >
            <Card className="p-6">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-6">Create New Course</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Course Title *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Advanced JavaScript"
                    value={newCourse.title}
                    onChange={(e) => setNewCourse({ ...newCourse, title: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Description
                  </label>
                  <textarea
                    placeholder="Course description and objectives"
                    value={newCourse.description}
                    onChange={(e) => setNewCourse({ ...newCourse, description: e.target.value })}
                    rows={4}
                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <Button 
                  onClick={handleCreateCourse}
                  disabled={loading}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  {loading ? 'Creating...' : 'Create Course'}
                </Button>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Manage Courses Tab */}
      <AnimatePresence>
        {activeTab === 'manage' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="space-y-4"
          >
            {loading && !courses.length ? (
              <Card className="p-8 text-center">
                <Clock className="w-8 h-8 text-gray-400 mx-auto mb-2 animate-spin" />
                <p className="text-gray-600 dark:text-gray-400">Loading courses...</p>
              </Card>
            ) : courses.length === 0 ? (
              <Card className="p-8 text-center">
                <BookOpen className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                <p className="text-gray-600 dark:text-gray-400">No courses yet. Create one to get started!</p>
              </Card>
            ) : (
              courses.map((course) => (
                <motion.div
                  key={course._id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <Card className="p-6">
                    {editingCourse === course._id ? (
                      // Edit Mode
                      <div className="space-y-4 mb-4">
                        <input
                          type="text"
                          value={editCourse.title}
                          onChange={(e) => setEditCourse({ ...editCourse, title: e.target.value })}
                          className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <textarea
                          value={editCourse.description}
                          onChange={(e) => setEditCourse({ ...editCourse, description: e.target.value })}
                          rows={3}
                          className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <div className="flex gap-2">
                          <Button
                            onClick={() => handleUpdateCourse(course._id)}
                            disabled={loading}
                            className="flex-1 bg-green-600 hover:bg-green-700 disabled:bg-gray-400"
                          >
                            Save Changes
                          </Button>
                          <Button
                            onClick={() => setEditingCourse(null)}
                            className="flex-1 bg-gray-600 hover:bg-gray-700"
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      // View Mode
                      <>
                        <div className="flex items-start justify-between mb-4">
                          <div className="flex-1">
                            <h3 className="text-xl font-semibold text-gray-900 dark:text-white">{course.title}</h3>
                            <p className="text-gray-600 dark:text-gray-400 mt-1">{course.description}</p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() => startEditCourse(course)}
                              className="p-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteCourse(course._id)}
                              className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Course Stats */}
                        <div className="grid grid-cols-2 gap-4 mb-6 pb-6 border-b border-gray-200 dark:border-gray-700">
                          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                            <Users className="w-4 h-4" />
                            <span>{course.students.length} Students</span>
                          </div>
                          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                            <FileText className="w-4 h-4" />
                            <span>{course.assignments?.length || 0} Assignments</span>
                          </div>
                        </div>

                        {/* Expandable Sections */}
                        {/* Students Section */}
                        <div className="mb-4 border-b border-gray-200 dark:border-gray-700 pb-4">
                          <button
                            onClick={() => setExpandedCourse(expandedCourse === `${course._id}-students` ? null : `${course._id}-students`)}
                            className="w-full flex items-center justify-between text-left hover:text-blue-600 dark:hover:text-blue-400 transition"
                          >
                            <span className="font-medium text-gray-900 dark:text-white">Students</span>
                            <ChevronDown
                              className={`w-4 h-4 transition-transform ${
                                expandedCourse === `${course._id}-students` ? 'rotate-180' : ''
                              }`}
                            />
                          </button>

                          <AnimatePresence>
                            {expandedCourse === `${course._id}-students` && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                className="mt-4 space-y-3"
                              >
                                {/* Add Student Dropdown */}
                                <div className="flex gap-2">
                                  <select
                                    value={selectedStudent.courseId === course._id ? selectedStudent.studentId : ''}
                                    onChange={(e) => setSelectedStudent({
                                      courseId: course._id,
                                      studentId: e.target.value
                                    })}
                                    className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  >
                                    <option value="">Select a student to add...</option>
                                    {getAvailableStudents(course._id, course.students).map(student => (
                                      <option key={student._id} value={student._id}>
                                        {student.name} ({student.email})
                                      </option>
                                    ))}
                                  </select>
                                  <Button
                                    onClick={() => handleAddStudent(course._id)}
                                    disabled={loading || !selectedStudent.studentId}
                                    className="bg-green-600 hover:bg-green-700 disabled:bg-gray-400"
                                  >
                                    <Plus className="w-4 h-4" />
                                  </Button>
                                </div>

                                {/* Current Students List */}
                                {course.students.length > 0 ? (
                                  <div className="mt-4 space-y-2 max-h-48 overflow-y-auto">
                                    {course.students.map(studentId => {
                                      const student = students.find(s => s._id === studentId);
                                      return (
                                        <div
                                          key={studentId}
                                          className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded-lg"
                                        >
                                          <div>
                                            <p className="font-medium text-gray-900 dark:text-white">{student?.name}</p>
                                            <p className="text-sm text-gray-600 dark:text-gray-400">{student?.email}</p>
                                          </div>
                                          <button
                                            onClick={() => handleRemoveStudent(course._id, studentId)}
                                            className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition"
                                          >
                                            <Trash2 className="w-4 h-4" />
                                          </button>
                                        </div>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <p className="text-sm text-gray-600 dark:text-gray-400 italic">No students enrolled yet</p>
                                )}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                        {/* Assignments Section */}
                        <div>
                          <button
                            onClick={() => setExpandedCourse(expandedCourse === `${course._id}-assignments` ? null : `${course._id}-assignments`)}
                            className="w-full flex items-center justify-between text-left hover:text-blue-600 dark:hover:text-blue-400 transition"
                          >
                            <span className="font-medium text-gray-900 dark:text-white">Assignments</span>
                            <ChevronDown
                              className={`w-4 h-4 transition-transform ${
                                expandedCourse === `${course._id}-assignments` ? 'rotate-180' : ''
                              }`}
                            />
                          </button>

                          <AnimatePresence>
                            {expandedCourse === `${course._id}-assignments` && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                className="mt-4 space-y-4"
                              >
                                {/* Add Assignment Form */}
                                {assignmentForm.courseId !== course._id && (
                                  <Button
                                    onClick={() => setAssignmentForm({ ...assignmentForm, courseId: course._id })}
                                    className="w-full bg-blue-600 hover:bg-blue-700"
                                  >
                                    <Plus className="w-4 h-4 mr-2" />
                                    Add Assignment
                                  </Button>
                                )}

                                {assignmentForm.courseId === course._id && (
                                  <div className="border border-blue-200 dark:border-blue-800 rounded-lg p-4 bg-blue-50 dark:bg-blue-900/10 space-y-3">
                                    <input
                                      type="text"
                                      placeholder="Assignment Title"
                                      value={assignmentForm.title}
                                      onChange={(e) => setAssignmentForm({ ...assignmentForm, title: e.target.value })}
                                      className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                    
                                    {/* Assignment Type Selection */}
                                    <div className="grid grid-cols-2 gap-3">
                                      <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                          Assignment Type
                                        </label>
                                        <select
                                          value={assignmentForm.type}
                                          onChange={(e) => setAssignmentForm({ ...assignmentForm, type: e.target.value })}
                                          className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        >
                                          <option value="quiz">Quiz</option>
                                          <option value="mcq">Multiple Choice</option>
                                          <option value="fill-in-blanks">Fill in the Blanks</option>
                                          <option value="essay">Essay</option>
                                        </select>
                                      </div>
                                      <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                          Difficulty
                                        </label>
                                        <select
                                          value={assignmentForm.difficulty}
                                          onChange={(e) => setAssignmentForm({ ...assignmentForm, difficulty: e.target.value })}
                                          className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        >
                                          <option value="easy">Easy</option>
                                          <option value="medium">Medium</option>
                                          <option value="hard">Hard</option>
                                        </select>
                                      </div>
                                    </div>

                                    {/* AI Generation Toggle */}
                                    <div className="flex items-center gap-3 p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800">
                                      <input
                                        type="checkbox"
                                        id={`ai-toggle-${course._id}`}
                                        checked={assignmentForm.useAI}
                                        onChange={(e) => setAssignmentForm({ ...assignmentForm, useAI: e.target.checked })}
                                        className="w-4 h-4 rounded"
                                      />
                                      <label htmlFor={`ai-toggle-${course._id}`} className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                        🤖 Generate questions with AI
                                      </label>
                                    </div>

                                    {/* AI Parameters (shown when AI is enabled) */}
                                    {assignmentForm.useAI && (
                                      <div className="space-y-3 p-3 bg-purple-50 dark:bg-purple-900/10 rounded-lg border border-purple-200 dark:border-purple-800">
                                        <input
                                          type="text"
                                          placeholder="Topic (e.g., Biology, Photosynthesis)"
                                          value={assignmentForm.topic}
                                          onChange={(e) => setAssignmentForm({ ...assignmentForm, topic: e.target.value })}
                                          className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        />
                                        <input
                                          type="number"
                                          placeholder="Number of Questions"
                                          min="1"
                                          max="20"
                                          value={assignmentForm.numberOfQuestions}
                                          onChange={(e) => setAssignmentForm({ ...assignmentForm, numberOfQuestions: e.target.value })}
                                          className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        />
                                      </div>
                                    )}

                                    <textarea
                                      placeholder="Description"
                                      value={assignmentForm.description}
                                      onChange={(e) => setAssignmentForm({ ...assignmentForm, description: e.target.value })}
                                      rows={2}
                                      className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                    <div className="grid grid-cols-2 gap-3">
                                      <input
                                        type="date"
                                        value={assignmentForm.dueDate}
                                        onChange={(e) => setAssignmentForm({ ...assignmentForm, dueDate: e.target.value })}
                                        className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                      />
                                      <input
                                        type="number"
                                        placeholder="Points"
                                        value={assignmentForm.points}
                                        onChange={(e) => setAssignmentForm({ ...assignmentForm, points: e.target.value })}
                                        className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                      />
                                    </div>
                                    <div className="flex gap-2">
                                      <Button
                                        onClick={() => handleAddAssignment()}
                                        disabled={loading}
                                        className="flex-1 bg-green-600 hover:bg-green-700 disabled:bg-gray-400"
                                      >
                                        {assignmentForm.useAI ? '✨ Generate & Save' : 'Save Assignment'}
                                      </Button>
                                      <Button
                                        onClick={() => setAssignmentForm({
                                          courseId: '',
                                          title: '',
                                          description: '',
                                          dueDate: '',
                                          points: '',
                                          type: 'quiz',
                                          topic: '',
                                          difficulty: 'medium',
                                          numberOfQuestions: '5',
                                          useAI: false
                                        })}
                                        className="flex-1 bg-gray-600 hover:bg-gray-700"
                                      >
                                        Cancel
                                      </Button>
                                    </div>
                                  </div>
                                )}

                                {/* Assignments List */}
                                {course.assignments && course.assignments.length > 0 ? (
                                  <div className="space-y-2 max-h-48 overflow-y-auto">
                                    {course.assignments.map(assignment => (
                                      <div
                                        key={assignment.id}
                                        className="p-3 bg-gray-50 dark:bg-gray-700 rounded-lg border-l-4 border-purple-500"
                                      >
                                        <div className="flex items-start justify-between">
                                          <div className="flex-1">
                                            <p className="font-medium text-gray-900 dark:text-white">{assignment.title}</p>
                                            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{assignment.description}</p>
                                            <div className="flex gap-4 mt-2 text-xs text-gray-600 dark:text-gray-400">
                                              <span>📅 {new Date(assignment.dueDate).toLocaleDateString()}</span>
                                              <span>⭐ {assignment.points} pts</span>
                                            </div>
                                          </div>
                                          <button
                                            onClick={() => {
                                              if (window.confirm('Are you sure you want to delete this assignment?')) {
                                                handleDeleteAssignment(course._id, assignment.id);
                                              }
                                            }}
                                            disabled={loading}
                                            className="ml-2 px-2 py-1 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 rounded transition-colors text-sm font-medium disabled:opacity-50"
                                            title="Delete assignment"
                                          >
                                            🗑️ Delete
                                          </button>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="text-sm text-gray-600 dark:text-gray-400 italic">No assignments yet</p>
                                )}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </>
                    )}
                  </Card>
                </motion.div>
              ))
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CourseManagement;
