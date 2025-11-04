import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, X, Eye, EyeOff, Download } from 'lucide-react';
import Button from './UI/Button';
import * as API from '../api/APICalls';

interface Question {
  id: string;
  question: string;
  type: 'quiz' | 'fill-in-blanks' | 'essay' | 'mcq';
  options?: string[];
  correctAnswer?: string;
  correctAnswers?: string[];
  explanation?: string;
  keyPoints?: string[];
  guidance?: string;
  points: number;
}

interface Submission {
  studentId: string;
  answers: Array<{
    questionId: string;
    studentAnswer: string;
    isCorrect: boolean;
    pointsEarned: number;
  }>;
  score: number;
  totalPoints: number;
  percentage: number;
  submittedAt: string;
  evaluatedAt: string | null;
  status: string;
}

interface TeacherAssignmentViewProps {
  assignmentId: string;
  courseId: string;
  onClose: () => void;
}

const TeacherAssignmentView: React.FC<TeacherAssignmentViewProps> = ({
  assignmentId,
  courseId,
  onClose
}) => {
  const [assignment, setAssignment] = useState<any>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAnswers, setShowAnswers] = useState(true);
  const [studentNames, setStudentNames] = useState<Record<string, string>>({});

  useEffect(() => {
    const fetchAssignment = async () => {
      try {
        setLoading(true);
        const data = await API.getAssignmentDetails(courseId, assignmentId);
        setAssignment(data);

        // Fetch student names (you may need to adjust this based on your API)
        if (data.submissions) {
          const names: Record<string, string> = {};
          for (const submission of data.submissions) {
            // In a real app, you'd have an endpoint to get user by ID
            // For now, we'll use studentId as placeholder
            names[submission.studentId] = `Student ${submission.studentId.substring(0, 8)}`;
          }
          setStudentNames(names);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load assignment');
      } finally {
        setLoading(false);
      }
    };

    fetchAssignment();
  }, [assignmentId, courseId]);

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white dark:bg-gray-900 rounded-lg p-6">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white dark:bg-gray-900 rounded-lg p-6 max-w-sm">
          <p className="text-red-600 dark:text-red-400">{error}</p>
          <Button onClick={onClose} className="mt-4 bg-gray-600 hover:bg-gray-700 w-full">
            Close
          </Button>
        </div>
      </div>
    );
  }

  if (!assignment) return null;

  const currentQuestion = assignment.questions[currentQuestionIndex];
  const isLastQuestion = currentQuestionIndex === assignment.questions.length - 1;

  const exportAnswersAsCSV = () => {
    const headers = ['Question', 'Type', 'Correct Answer', 'Explanation', 'Key Points'];
    const rows = assignment.questions.map((q: Question) => [
      q.question,
      q.type,
      q.correctAnswer || q.correctAnswers?.join(', ') || 'N/A',
      q.explanation || '',
      q.keyPoints?.join('; ') || ''
    ]);

    const csvContent = [
      ['Assignment:', assignment.title],
      ['Type:', assignment.type],
      ['Topic:', assignment.topic],
      ['Difficulty:', assignment.difficulty],
      [],
      headers,
      ...rows
    ]
      .map((row: any[]) => row.map((cell: any) => `"${cell}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${assignment.title}_answers.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white dark:bg-gray-900 rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto flex flex-col"
      >
        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-purple-600 to-purple-700 dark:from-purple-900 dark:to-purple-800 text-white p-6 border-b border-purple-500 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold">{assignment.title}</h2>
            <p className="text-purple-100">
              {assignment.topic} • {assignment.difficulty} • {assignment.totalQuestions} questions
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-white/70 hover:text-white transition"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Main Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Toggle and Export */}
          <div className="flex items-center justify-between">
            <button
              onClick={() => setShowAnswers(!showAnswers)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 hover:bg-purple-200 dark:hover:bg-purple-900/50 transition"
            >
              {showAnswers ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              {showAnswers ? 'Hide Answers' : 'Show Answers'}
            </button>
            <button
              onClick={exportAnswersAsCSV}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 hover:bg-green-200 dark:hover:bg-green-900/50 transition"
            >
              <Download className="w-4 h-4" />
              Export Answers
            </button>
          </div>

          {/* Question Display */}
          <AnimatePresence mode="wait">
            <motion.div
              key={currentQuestion.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6 bg-gray-50 dark:bg-gray-800 rounded-lg p-6"
            >
              {/* Question Header */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                  Question {currentQuestionIndex + 1} of {assignment.questions.length}
                </h3>
                <p className="text-gray-700 dark:text-gray-300 text-base leading-relaxed">
                  {currentQuestion.question}
                </p>
              </div>

              {/* MCQ Options */}
              {currentQuestion.type === 'mcq' && currentQuestion.options && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-gray-600 dark:text-gray-400">Options:</p>
                  {currentQuestion.options.map((option: string, idx: number) => {
                    const isCorrect = option === currentQuestion.correctAnswer;
                    return (
                      <div
                        key={idx}
                        className={`p-3 rounded-lg border-2 transition ${
                          isCorrect
                            ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
                            : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700'
                        }`}
                      >
                        <p className="text-gray-700 dark:text-gray-300">{option}</p>
                        {isCorrect && (
                          <p className="text-xs text-green-600 dark:text-green-400 mt-1">✓ Correct Answer</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Fill-in-the-Blank Answer */}
              {currentQuestion.type === 'fill-in-blanks' && showAnswers && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-gray-600 dark:text-gray-400">Correct Answer:</p>
                  <div className="p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border-2 border-green-500">
                    <p className="text-green-700 dark:text-green-300 font-medium">
                      {currentQuestion.correctAnswer || 'N/A'}
                    </p>
                  </div>
                </div>
              )}

              {/* Essay Guidance */}
              {currentQuestion.type === 'essay' && showAnswers && (
                <div className="space-y-4">
                  {currentQuestion.keyPoints && currentQuestion.keyPoints.length > 0 && (
                    <div>
                      <p className="text-sm font-semibold text-gray-600 dark:text-gray-400 mb-2">Key Points to Look For:</p>
                      <ul className="space-y-1">
                        {currentQuestion.keyPoints.map((point: string, idx: number) => (
                          <li key={idx} className="text-gray-700 dark:text-gray-300 text-sm flex items-start">
                            <span className="text-green-600 dark:text-green-400 mr-2">•</span>
                            {point}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {currentQuestion.guidance && (
                    <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-300 dark:border-blue-700">
                      <p className="text-blue-700 dark:text-blue-300 text-sm">
                        <strong>Guidance for Grading:</strong> {currentQuestion.guidance}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Explanation */}
              {showAnswers && currentQuestion.explanation && (
                <div className="p-3 rounded-lg bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-300 dark:border-yellow-700">
                  <p className="text-yellow-700 dark:text-yellow-300 text-sm">
                    <strong>Explanation:</strong> {currentQuestion.explanation}
                  </p>
                </div>
              )}

              {/* Points */}
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Points: <span className="font-semibold text-gray-900 dark:text-white">{currentQuestion.points}</span>
              </p>
            </motion.div>
          </AnimatePresence>

          {/* Submissions Summary */}
          {assignment.submissions && assignment.submissions.length > 0 && (
            <div className="space-y-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg p-6 border border-blue-300 dark:border-blue-700">
              <h4 className="font-semibold text-gray-900 dark:text-white mb-4">Student Submissions ({assignment.submissions.length})</h4>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {assignment.submissions.map((submission: Submission) => (
                  <div
                    key={submission.studentId}
                    className="p-3 bg-white dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700 cursor-pointer hover:shadow-md transition"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">
                          {studentNames[submission.studentId]}
                        </p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          Submitted: {new Date(submission.submittedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className={`text-lg font-bold ${
                          submission.percentage >= 80
                            ? 'text-green-600'
                            : submission.percentage >= 60
                            ? 'text-blue-600'
                            : submission.percentage >= 40
                            ? 'text-orange-600'
                            : 'text-red-600'
                        }`}>
                          {submission.percentage}%
                        </p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          {submission.score}/{submission.totalPoints}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Navigation */}
        <div className="border-t border-gray-200 dark:border-gray-700 p-6 bg-gray-50 dark:bg-gray-800 flex items-center justify-between gap-3">
          <Button
            onClick={() => setCurrentQuestionIndex(Math.max(0, currentQuestionIndex - 1))}
            disabled={currentQuestionIndex === 0}
            className="bg-gray-600 hover:bg-gray-700 disabled:bg-gray-300"
          >
            <ChevronLeft className="w-4 h-4 mr-1" />
            Previous
          </Button>

          <span className="text-sm text-gray-600 dark:text-gray-400">
            Question {currentQuestionIndex + 1} of {assignment.questions.length}
          </span>

          {!isLastQuestion ? (
            <Button
              onClick={() => setCurrentQuestionIndex(Math.min(assignment.questions.length - 1, currentQuestionIndex + 1))}
              className="bg-purple-600 hover:bg-purple-700"
            >
              Next
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          ) : (
            <Button
              onClick={onClose}
              className="bg-purple-600 hover:bg-purple-700"
            >
              Close
            </Button>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default TeacherAssignmentView;
