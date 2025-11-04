import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Send, AlertCircle, CheckCircle } from 'lucide-react';
import Button from './UI/Button';
import AssignmentResults from './AssignmentResults';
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

interface Assignment {
  id: string;
  title: string;
  description: string;
  type: 'quiz' | 'fill-in-blanks' | 'essay' | 'mcq';
  topic: string;
  difficulty: string;
  questions: Question[];
  totalQuestions: number;
  points: number;
  dueDate: string;
}

interface StudentAssignmentViewProps {
  assignment: Assignment;
  courseId: string;
  onClose: () => void;
  onSubmitSuccess: () => void;
}

const StudentAssignmentView: React.FC<StudentAssignmentViewProps> = ({
  assignment,
  courseId,
  onClose,
  onSubmitSuccess
}) => {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);
  const [submission, setSubmission] = useState<any>(null);
  const [showResults, setShowResults] = useState(false);

  const currentQuestion = assignment.questions[currentQuestionIndex];
  const isLastQuestion = currentQuestionIndex === assignment.questions.length - 1;
  const answeredCount = Object.keys(answers).length;
  const progressPercentage = (answeredCount / assignment.questions.length) * 100;

  const handleAnswerChange = (questionId: string, answer: string) => {
    setAnswers(prev => ({
      ...prev,
      [questionId]: answer
    }));
  };

  const handleSubmit = async () => {
    try {
      setSubmitting(true);
      setError(null);

      // Prepare submission data
      const submissionAnswers = assignment.questions.map(q => ({
        questionId: q.id,
        studentAnswer: answers[q.id] || ''
      }));

      const result = await API.submitAssignmentAnswers(courseId, assignment.id, {
        answers: submissionAnswers
      });

      // Store submission data and show results
      setSubmission(result);
      setShowResults(true);
      setSuccess('Assignment submitted successfully!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit assignment');
    } finally {
      setSubmitting(false);
      setShowConfirmSubmit(false);
    }
  };

  return (
    <>
      {/* Show Results Modal if submitted */}
      {showResults && submission && (
        <AssignmentResults
          questions={assignment.questions}
          submission={submission.submission}
          assignmentTitle={assignment.title}
          onClose={() => {
            setShowResults(false);
            onSubmitSuccess();
          }}
        />
      )}

      {/* Original Assignment Modal */}
      {!showResults && (
        <div className="fixed inset-0 bg-black/50 dark:bg-black/70 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-white dark:bg-gray-900 rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
          >
        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-blue-700 dark:from-blue-900 dark:to-blue-800 text-white p-6 border-b border-blue-500">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-2xl font-bold">{assignment.title}</h2>
            <button
              onClick={onClose}
              className="text-white/70 hover:text-white transition"
            >
              ✕
            </button>
          </div>
          <p className="text-blue-100 mb-4">{assignment.topic} • {assignment.difficulty} difficulty</p>
          
          {/* Progress Bar */}
          <div className="w-full bg-blue-500/20 rounded-full h-2">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPercentage}%` }}
              transition={{ duration: 0.3 }}
              className="bg-white h-2 rounded-full"
            />
          </div>
          <p className="text-sm text-blue-100 mt-2">
            {answeredCount} of {assignment.questions.length} answered
          </p>
        </div>

        {/* Messages */}
        <div className="p-6 space-y-3">
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 flex-shrink-0" />
                <span className="text-red-700 dark:text-red-300 text-sm">{error}</span>
              </motion.div>
            )}
            {success && (
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-3 flex items-center gap-2"
              >
                <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400 flex-shrink-0" />
                <span className="text-green-700 dark:text-green-300 text-sm">{success}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Question Content */}
        <div className="p-6 border-t border-gray-200 dark:border-gray-700 space-y-6 min-h-[300px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentQuestion.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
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

              {/* Question Type: MCQ */}
              {currentQuestion.type === 'mcq' && currentQuestion.options && (
                <div className="space-y-2">
                  {currentQuestion.options.map((option, idx) => (
                    <label
                      key={idx}
                      className="flex items-center p-3 border border-gray-300 dark:border-gray-600 rounded-lg cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20 transition"
                    >
                      <input
                        type="radio"
                        name={`question-${currentQuestion.id}`}
                        value={option}
                        checked={answers[currentQuestion.id] === option}
                        onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
                        className="w-4 h-4 rounded-full"
                      />
                      <span className="ml-3 text-gray-700 dark:text-gray-300">{option}</span>
                    </label>
                  ))}
                </div>
              )}

              {/* Question Type: Fill in the Blank */}
              {currentQuestion.type === 'fill-in-blanks' && (
                <input
                  type="text"
                  placeholder="Type your answer here..."
                  value={answers[currentQuestion.id] || ''}
                  onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              )}

              {/* Question Type: Essay */}
              {currentQuestion.type === 'essay' && (
                <textarea
                  placeholder="Write your essay answer here (at least a few sentences)..."
                  value={answers[currentQuestion.id] || ''}
                  onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
                  rows={6}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              )}

              {/* Points */}
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Points: <span className="font-semibold">{currentQuestion.points}</span>
              </p>
            </motion.div>
          </AnimatePresence>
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

          {!isLastQuestion ? (
            <Button
              onClick={() => setCurrentQuestionIndex(Math.min(assignment.questions.length - 1, currentQuestionIndex + 1))}
              className="bg-blue-600 hover:bg-blue-700"
            >
              Next
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          ) : (
            <Button
              onClick={() => setShowConfirmSubmit(true)}
              disabled={submitting || answeredCount === 0}
              className="bg-green-600 hover:bg-green-700 disabled:bg-gray-400"
            >
              <Send className="w-4 h-4 mr-2" />
              Submit Assignment
            </Button>
          )}
        </div>

        {/* Confirm Submit Dialog */}
        <AnimatePresence>
          {showConfirmSubmit && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
              onClick={() => setShowConfirmSubmit(false)}
            >
              <motion.div
                initial={{ scale: 0.95 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0.95 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-white dark:bg-gray-900 rounded-lg shadow-xl p-6 max-w-sm"
              >
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                  Submit Assignment?
                </h3>
                <p className="text-gray-600 dark:text-gray-400 mb-6">
                  You have answered {answeredCount} out of {assignment.questions.length} questions. 
                  {answeredCount < assignment.questions.length && (
                    <span className="block text-sm mt-2">
                      Unanswered questions will be marked as incorrect.
                    </span>
                  )}
                </p>
                <div className="flex gap-3">
                  <Button
                    onClick={() => setShowConfirmSubmit(false)}
                    className="flex-1 bg-gray-600 hover:bg-gray-700"
                  >
                    Continue Answering
                  </Button>
                  <Button
                    onClick={handleSubmit}
                    disabled={submitting}
                    className="flex-1 bg-green-600 hover:bg-green-700 disabled:bg-gray-400"
                  >
                    {submitting ? 'Submitting...' : 'Submit'}
                  </Button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
          </motion.div>
        </div>
      )}
    </>
  );
};

export default StudentAssignmentView;
