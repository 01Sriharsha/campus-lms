import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { X, Check, X as XIcon, Clock, Award, BarChart3 } from 'lucide-react';
import Card from './UI/Card';
import Button from './UI/Button';

interface Question {
  id: string;
  question: string;
  type: 'quiz' | 'fill-in-blanks' | 'essay' | 'mcq';
  options?: string[];
  correctAnswer?: string;
  correctAnswers?: string[];
  explanation?: string;
  keyPoints?: string[];
  points: number;
}

interface Submission {
  studentId: string;
  answers: Array<{
    questionId: string;
    studentAnswer: string | string[];
    isCorrect: boolean;
    pointsEarned: number;
  }>;
  score: number;
  totalPoints: number;
  percentage: number;
  submittedAt: string;
  evaluatedAt?: string;
  status: 'pending' | 'submitted' | 'evaluated';
}

interface AssignmentResultsProps {
  questions: Question[];
  submission: Submission;
  assignmentTitle: string;
  onClose: () => void;
  onRetry?: () => void;
}

const AssignmentResults: React.FC<AssignmentResultsProps> = ({
  questions,
  submission,
  assignmentTitle,
  onClose,
  onRetry
}) => {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

  const currentQuestion = questions[currentQuestionIndex];
  const currentAnswer = submission.answers[currentQuestionIndex];

  const getAnswerStatus = (answer: any) => {
    if (answer?.status === 'pending') {
      return { status: 'pending', label: 'Pending Review' };
    }
    return answer?.isCorrect ? { status: 'correct', label: 'Correct' } : { status: 'incorrect', label: 'Incorrect' };
  };

  const getScoreColor = (percentage: number) => {
    if (percentage >= 80) return 'text-green-600 dark:text-green-400';
    if (percentage >= 60) return 'text-blue-600 dark:text-blue-400';
    if (percentage >= 40) return 'text-orange-600 dark:text-orange-400';
    return 'text-red-600 dark:text-red-400';
  };

  const getScoreBgColor = (percentage: number) => {
    if (percentage >= 80) return 'bg-green-50 dark:bg-green-900/30';
    if (percentage >= 60) return 'bg-blue-50 dark:bg-blue-900/30';
    if (percentage >= 40) return 'bg-orange-50 dark:bg-orange-900/30';
    return 'bg-red-50 dark:bg-red-900/30';
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const answerStatus = getAnswerStatus(currentAnswer);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white dark:bg-gray-800 rounded-xl max-w-3xl w-full max-h-[90vh] overflow-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-gray-700 dark:to-gray-600 border-b border-gray-200 dark:border-gray-600 p-6 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              {assignmentTitle}
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              Submitted on {formatDate(submission.submittedAt)}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white dark:hover:bg-gray-700 rounded-lg transition-colors"
          >
            <X className="w-6 h-6 text-gray-500" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Score Summary */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`${getScoreBgColor(submission.percentage)} rounded-lg p-6 border border-gray-200 dark:border-gray-700`}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Overall Score</p>
                <div className="flex items-baseline gap-2 mt-2">
                  <span className={`text-5xl font-bold ${getScoreColor(submission.percentage)}`}>
                    {submission.percentage}%
                  </span>
                  <span className="text-gray-600 dark:text-gray-400">
                    {submission.score} / {submission.totalPoints} points
                  </span>
                </div>
              </div>
              <Award className={`w-16 h-16 ${getScoreColor(submission.percentage)}`} />
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${submission.percentage}%` }}
                transition={{ duration: 1, ease: 'easeOut' }}
                className={`h-full ${
                  submission.percentage >= 80
                    ? 'bg-green-600'
                    : submission.percentage >= 60
                    ? 'bg-blue-600'
                    : submission.percentage >= 40
                    ? 'bg-orange-600'
                    : 'bg-red-600'
                }`}
              />
            </div>

            {/* Score Feedback */}
            <div className="mt-4 text-sm font-medium">
              {submission.percentage >= 80 && (
                <p className="text-green-700 dark:text-green-300">
                  ✨ Excellent performance! You've mastered this material.
                </p>
              )}
              {submission.percentage >= 60 && submission.percentage < 80 && (
                <p className="text-blue-700 dark:text-blue-300">
                  👍 Good job! Review the incorrect answers to improve further.
                </p>
              )}
              {submission.percentage >= 40 && submission.percentage < 60 && (
                <p className="text-orange-700 dark:text-orange-300">
                  📚 Keep practicing! Focus on the areas where you struggled.
                </p>
              )}
              {submission.percentage < 40 && (
                <p className="text-red-700 dark:text-red-300">
                  💪 Don't give up! Review the material and try again.
                </p>
              )}
            </div>
          </motion.div>

          {/* Question Breakdown */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Question Breakdown
            </h3>

            {/* Question Selector */}
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 mb-6">
              {questions.map((_, index) => {
                const answer = submission.answers[index];
                const isCurrentQuestion = index === currentQuestionIndex;
                const questionStatus = answer?.isCorrect ? 'correct' : answer?.status === 'pending' ? 'pending' : 'incorrect';

                return (
                  <button
                    key={index}
                    onClick={() => setCurrentQuestionIndex(index)}
                    className={`p-3 rounded-lg font-medium transition-all ${
                      isCurrentQuestion
                        ? 'ring-2 ring-blue-500 bg-blue-50 dark:bg-blue-900/30'
                        : ''
                    } ${
                      questionStatus === 'correct'
                        ? 'bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-900/50'
                        : questionStatus === 'pending'
                        ? 'bg-yellow-50 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 hover:bg-yellow-100 dark:hover:bg-yellow-900/50'
                        : 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50'
                    }`}
                  >
                    Q{index + 1}
                  </button>
                );
              })}
            </div>

            {/* Current Question Detail */}
            <Card className="p-6 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                    Question {currentQuestionIndex + 1} of {questions.length}
                  </p>
                  <p className="text-xl font-semibold text-gray-900 dark:text-white mt-2">
                    {currentQuestion.question}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                    answerStatus.status === 'correct'
                      ? 'bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-400'
                      : answerStatus.status === 'pending'
                      ? 'bg-yellow-100 dark:bg-yellow-900/50 text-yellow-700 dark:text-yellow-400'
                      : 'bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-400'
                  }`}>
                    {answerStatus.label}
                  </span>
                  <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                    {currentAnswer?.pointsEarned}/{currentQuestion.points} pts
                  </span>
                </div>
              </div>

              {/* Question Type Specific Display */}
              {(currentQuestion.type === 'quiz' || currentQuestion.type === 'mcq') && (
                <div className="space-y-3 mt-6">
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Options:</p>
                  <div className="space-y-2">
                    {currentQuestion.options?.map((option, idx) => {
                      const isCorreectOption = option === currentQuestion.correctAnswer;
                      const isStudentChoice = option === currentAnswer?.studentAnswer;

                      return (
                        <div
                          key={idx}
                          className={`p-3 rounded-lg border-2 transition-all ${
                            isCorreectOption
                              ? 'border-green-500 bg-green-50 dark:bg-green-900/30'
                              : isStudentChoice && !currentAnswer?.isCorrect
                              ? 'border-red-500 bg-red-50 dark:bg-red-900/30'
                              : 'border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/50'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div className="flex-1">
                              <p className="text-sm text-gray-900 dark:text-white">{option}</p>
                            </div>
                            {isCorreectOption && (
                              <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                            )}
                            {isStudentChoice && !currentAnswer?.isCorrect && (
                              <XIcon className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {currentQuestion.type === 'fill-in-blanks' && (
                <div className="space-y-4 mt-6">
                  <div>
                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Your Answer:</p>
                    <div className={`p-3 rounded-lg border-2 ${
                      currentAnswer?.isCorrect
                        ? 'border-green-500 bg-green-50 dark:bg-green-900/30'
                        : 'border-red-500 bg-red-50 dark:bg-red-900/30'
                    }`}>
                      <p className="text-gray-900 dark:text-white italic">"{currentAnswer?.studentAnswer}"</p>
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Correct Answer:</p>
                    <div className="p-3 rounded-lg border-2 border-green-500 bg-green-50 dark:bg-green-900/30">
                      <p className="text-gray-900 dark:text-white italic">"{currentQuestion.correctAnswer}"</p>
                    </div>
                  </div>
                </div>
              )}

              {currentQuestion.type === 'essay' && (
                <div className="space-y-4 mt-6">
                  <div>
                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Your Answer:</p>
                    <div className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/50 max-h-40 overflow-auto">
                      <p className="text-gray-900 dark:text-white text-sm whitespace-pre-wrap">
                        {currentAnswer?.studentAnswer}
                      </p>
                    </div>
                  </div>
                  {currentQuestion.type === 'essay' && currentAnswer?.status === 'pending' && (
                    <div className="p-4 rounded-lg bg-yellow-50 dark:bg-yellow-900/30 border border-yellow-200 dark:border-yellow-700">
                      <div className="flex gap-2">
                        <Clock className="w-5 h-5 text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" />
                        <div>
                          <p className="font-medium text-yellow-900 dark:text-yellow-200">Pending Teacher Review</p>
                          <p className="text-sm text-yellow-800 dark:text-yellow-300 mt-1">
                            Your essay answer is being reviewed by your teacher and will be graded soon.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                  {currentQuestion.keyPoints && currentQuestion.keyPoints.length > 0 && (
                    <div>
                      <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Key Points to Consider:</p>
                      <ul className="space-y-2">
                        {currentQuestion.keyPoints.map((point, idx) => (
                          <li key={idx} className="flex gap-2 text-sm text-gray-600 dark:text-gray-400">
                            <span className="text-blue-600 dark:text-blue-400 font-bold flex-shrink-0">•</span>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Explanation */}
              {currentQuestion.explanation && (
                <div className="mt-6 p-4 rounded-lg bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-700">
                  <p className="text-sm font-medium text-blue-900 dark:text-blue-200 mb-2">Explanation:</p>
                  <p className="text-sm text-blue-800 dark:text-blue-300">
                    {currentQuestion.explanation}
                  </p>
                </div>
              )}

              {/* Guidance for incorrect answers */}
              {!currentAnswer?.isCorrect && currentQuestion.type !== 'essay' && (
                <div className="mt-6 p-4 rounded-lg bg-orange-50 dark:bg-orange-900/30 border border-orange-200 dark:border-orange-700">
                  <p className="text-sm font-medium text-orange-900 dark:text-orange-200">Tip for Improvement:</p>
                  <p className="text-sm text-orange-800 dark:text-orange-300 mt-2">
                    Review the course material related to this topic and try similar practice problems.
                  </p>
                </div>
              )}
            </Card>

            {/* Navigation */}
            <div className="flex items-center justify-between mt-6">
              <Button
                variant="outline"
                onClick={() => setCurrentQuestionIndex(Math.max(0, currentQuestionIndex - 1))}
                disabled={currentQuestionIndex === 0}
              >
                Previous
              </Button>
              <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {currentQuestionIndex + 1} / {questions.length}
              </span>
              <Button
                variant="outline"
                onClick={() => setCurrentQuestionIndex(Math.min(questions.length - 1, currentQuestionIndex + 1))}
                disabled={currentQuestionIndex === questions.length - 1}
              >
                Next
              </Button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 pt-6 border-t border-gray-200 dark:border-gray-700">
            {onRetry && (
              <Button
                onClick={onRetry}
                className="flex-1"
              >
                Try Again
              </Button>
            )}
            <Button
              variant="outline"
              onClick={onClose}
              className={onRetry ? '' : 'flex-1'}
            >
              Close
            </Button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default AssignmentResults;
