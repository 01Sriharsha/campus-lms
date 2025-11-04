import mongoose from 'mongoose';

const { Schema } = mongoose;

const courseSchema = new Schema({
  title: { type: String, required: true },
  description: { type: String },
  teacherId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  students: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  content: [{ 
    type: new Schema({
      type: { type: String }, // e.g., 'video', 'article', etc.
      value: { type: String },
    }, { _id: false })
  }],
  assignments: [{ 
    type: new Schema({
      id: { type: String },
      title: { type: String },
      description: { type: String },
      dueDate: { type: Date },
      points: { type: Number, default: 100 },
      type: { 
        type: String, 
        enum: ['quiz', 'fill-in-blanks', 'essay', 'mcq'], 
        default: 'quiz' 
      },
      topic: { type: String },
      difficulty: { 
        type: String, 
        enum: ['easy', 'medium', 'hard'], 
        default: 'medium' 
      },
      questions: [{
        id: { type: String },
        question: { type: String },
        type: { type: String }, // 'mcq', 'fill-blank', 'essay', 'short-answer'
        options: [{ type: String }], // For MCQ
        correctAnswer: { type: String }, // For fill-blanks and short answers
        correctAnswers: [{ type: String }], // For MCQ - array of correct option indices or texts
        explanation: { type: String }, // Explanation for the answer
        points: { type: Number, default: 10 }
      }],
      totalQuestions: { type: Number },
      generatedAt: { type: Date },
      generatedBy: { type: String, default: 'gemini' }, // Track AI provider
      submissions: [{
        studentId: { type: Schema.Types.ObjectId, ref: 'User' },
        answers: [{
          questionId: { type: String },
          studentAnswer: { type: String },
          isCorrect: { type: Boolean },
          pointsEarned: { type: Number }
        }],
        score: { type: Number },
        totalPoints: { type: Number },
        percentage: { type: Number },
        submittedAt: { type: Date, default: Date.now },
        evaluatedAt: { type: Date },
        status: { type: String, enum: ['pending', 'submitted', 'evaluated'], default: 'pending' }
      }]
    })
  }],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

// Automatically update `updatedAt`
courseSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

export const Course = mongoose.model('Course', courseSchema);

