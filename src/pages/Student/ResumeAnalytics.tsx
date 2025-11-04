import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Upload,
  FileText,
  CheckCircle,
  AlertCircle,
  TrendingUp,
  Loader,
  X,
  RefreshCw,
  BookOpen,
  Youtube,
  ExternalLink,
} from 'lucide-react';
import Card from '../../components/UI/Card';

interface YouTubeResource {
  title: string;
  url: string;
  source: string;
}

interface AnalysisResult {
  fields: {
    name?: string;
    emails: string[];
    phones: string[];
    skills: string[];
    total_experience_years: number;
    education_level: number;
  };
  sections: Record<string, string>;
  sections_formatted: Record<string, string>;
  skill_gaps: string[];
  recommendations: string[];
  ats_score: number;
  youtube_resources?: YouTubeResource[];
  rationale: {
    mode: string;
    weights?: Record<string, number>;
    components?: Record<string, number>;
    matched_skills?: string[];
    missing_skills?: string[];
    required_years?: number;
    resume_years?: number;
    required_education_level?: number;
    resume_education_level?: number;
  };
}

const ResumeAnalytics: React.FC = () => {
  const [selectedResume, setSelectedResume] = useState<File | null>(null);
  const [selectedJD, setSelectedJD] = useState<File | null>(null);
  const [jobDescriptionText, setJobDescriptionText] = useState('');
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const jdFileInputRef = useRef<HTMLInputElement>(null);

  const handleResumeSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      setSelectedResume(e.target.files[0]);
      setError(null);
    }
  };

  const handleJDSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      setSelectedJD(e.target.files[0]);
      setError(null);
    }
  };

  const handleAnalyze = async () => {
    if (!selectedResume) {
      setError('Please select a resume file');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('resume', selectedResume);

      if (selectedJD) {
        formData.append('jd', selectedJD);
      } else if (jobDescriptionText.trim()) {
        formData.append('job_description', jobDescriptionText);
      }

      const response = await fetch('http://localhost:8000/analyze', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Analysis failed');
      }

      const data = await response.json();
      setAnalysis(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred during analysis');
      console.error('Analysis error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setSelectedResume(null);
    setSelectedJD(null);
    setJobDescriptionText('');
    setAnalysis(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (jdFileInputRef.current) jdFileInputRef.current.value = '';
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'from-green-500 to-emerald-500';
    if (score >= 60) return 'from-blue-500 to-cyan-500';
    if (score >= 40) return 'from-yellow-500 to-orange-500';
    return 'from-red-500 to-pink-500';
  };

  const getScoreLabel = (score: number) => {
    if (score >= 80) return 'Excellent';
    if (score >= 60) return 'Good';
    if (score >= 40) return 'Fair';
    return 'Needs Improvement';
  };

  const educationLevelMap = {
    0: 'No degree',
    1: "Bachelor's",
    2: "Master's",
    3: 'PhD',
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-3">
            <FileText className="w-10 h-10 text-primary-600" />
            Resume Analytics
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Upload your resume and get instant ATS scoring, skill analysis, and personalized recommendations
          </p>
        </motion.div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Upload Section */}
          {!analysis ? (
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="lg:col-span-1"
            >
              <Card className="sticky top-6">
                <div className="p-6">
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-6">
                    Upload & Analyze
                  </h2>

                  {/* Resume Upload */}
                  <div className="mb-6">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Resume File *
                    </label>
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="border-2 border-dashed border-primary-300 dark:border-primary-700 rounded-lg p-6 cursor-pointer hover:border-primary-500 dark:hover:border-primary-500 transition-colors bg-primary-50 dark:bg-primary-900/20"
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.docx,.txt"
                        onChange={handleResumeSelect}
                        className="hidden"
                      />
                      <div className="flex flex-col items-center justify-center">
                        <Upload className="w-8 h-8 text-primary-600 mb-2" />
                        <p className="text-sm font-medium text-gray-900 dark:text-white">
                          {selectedResume ? selectedResume.name : 'Click to upload'}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          PDF, DOCX, or TXT
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Job Description Upload or Text */}
                  <div className="mb-6">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Job Description (Optional)
                    </label>

                    {/* File Upload */}
                    <div
                      onClick={() => jdFileInputRef.current?.click()}
                      className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-4 cursor-pointer hover:border-gray-400 dark:hover:border-gray-500 transition-colors mb-3 bg-gray-50 dark:bg-gray-800/50"
                    >
                      <input
                        ref={jdFileInputRef}
                        type="file"
                        accept=".pdf,.docx,.txt"
                        onChange={handleJDSelect}
                        className="hidden"
                      />
                      <div className="flex items-center justify-center gap-2">
                        <Upload className="w-5 h-5 text-gray-400" />
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          {selectedJD ? selectedJD.name : 'Upload JD file'}
                        </p>
                      </div>
                    </div>

                    {/* Text Input */}
                    <div className="relative">
                      <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">Or paste text:</p>
                      <textarea
                        value={jobDescriptionText}
                        onChange={(e) => setJobDescriptionText(e.target.value)}
                        placeholder="Paste job description here..."
                        className="w-full h-32 p-3 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                      />
                    </div>
                  </div>

                  {/* Error Message */}
                  {error && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex gap-3"
                    >
                      <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                      <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
                    </motion.div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex gap-3">
                    <button
                      onClick={handleAnalyze}
                      disabled={loading || !selectedResume}
                      className="flex-1 bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 disabled:from-gray-400 disabled:to-gray-500 text-white font-semibold py-3 rounded-lg transition-all duration-200 flex items-center justify-center gap-2"
                    >
                      {loading ? (
                        <>
                          <Loader className="w-5 h-5 animate-spin" />
                          Analyzing...
                        </>
                      ) : (
                        <>
                          <TrendingUp className="w-5 h-5" />
                          Analyze
                        </>
                      )}
                    </button>
                    {analysis && (
                      <button
                        onClick={handleReset}
                        className="px-4 py-3 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white rounded-lg transition-all duration-200 flex items-center justify-center"
                      >
                        <RefreshCw className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                </div>
              </Card>
            </motion.div>
          ) : null}

          {/* Results Section */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className={analysis ? 'lg:col-span-3' : 'lg:col-span-2'}
          >
            <AnimatePresence>
              {analysis && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="space-y-6"
                >
                  {/* ATS Score Card */}
                  <Card>
                    <div className="p-8">
                      <div className="flex items-start justify-between mb-6">
                        <div>
                          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                            ATS Score
                          </h2>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            Your resume's ATS compatibility rating
                          </p>
                        </div>
                        <button
                          onClick={handleReset}
                          className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                        >
                          <X className="w-6 h-6 text-gray-600 dark:text-gray-400" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        {/* Score Display */}
                        <div className="flex items-center justify-center">
                          <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ type: 'spring', stiffness: 100 }}
                            className="relative w-40 h-40"
                          >
                            <svg className="w-full h-full transform -rotate-90">
                              <circle
                                cx="80"
                                cy="80"
                                r="70"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="8"
                                className="text-gray-200 dark:text-gray-700"
                              />
                              <motion.circle
                                cx="80"
                                cy="80"
                                r="70"
                                fill="none"
                                strokeWidth="8"
                                strokeDasharray={`${2 * Math.PI * 70}`}
                                strokeDashoffset={`${2 * Math.PI * 70 * (1 - analysis.ats_score / 100)}`}
                                className={`text-transparent bg-gradient-to-r ${getScoreColor(analysis.ats_score)}`}
                                initial={{ strokeDashoffset: 2 * Math.PI * 70 }}
                                animate={{
                                  strokeDashoffset: 2 * Math.PI * 70 * (1 - analysis.ats_score / 100),
                                }}
                                transition={{ duration: 1.5, ease: 'easeOut' }}
                              />
                            </svg>
                            <div className="absolute inset-0 flex items-center justify-center">
                              <div className="text-center">
                                <motion.div
                                  initial={{ opacity: 0 }}
                                  animate={{ opacity: 1 }}
                                  transition={{ delay: 0.5 }}
                                  className="text-4xl font-bold text-gray-900 dark:text-white"
                                >
                                  {analysis.ats_score.toFixed(1)}
                                </motion.div>
                                <div className="text-xs text-gray-500 dark:text-gray-400">
                                  / 100
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        </div>

                        {/* Score Details */}
                        <div className="space-y-4">
                          <motion.div
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.2 }}
                            className="flex items-start gap-3 p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg"
                          >
                            <div className="mt-1">
                              <CheckCircle
                                className={`w-5 h-5 ${
                                  analysis.ats_score >= 80
                                    ? 'text-green-500'
                                    : 'text-gray-400'
                                }`}
                              />
                            </div>
                            <div>
                              <p className="font-medium text-gray-900 dark:text-white">
                                Rating
                              </p>
                              <p className="text-sm text-gray-600 dark:text-gray-400">
                                {getScoreLabel(analysis.ats_score)}
                              </p>
                            </div>
                          </motion.div>

                          {analysis.rationale?.components && (
                            <motion.div
                              initial={{ opacity: 0, x: 20 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: 0.3 }}
                              className="space-y-3"
                            >
                              {Object.entries(analysis.rationale.components).map(
                                ([key, value], idx) => (
                                  <div
                                    key={key}
                                    className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg"
                                  >
                                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300 capitalize">
                                      {key.replace(/_/g, ' ')}
                                    </span>
                                    <motion.div
                                      initial={{ width: 0 }}
                                      animate={{ width: '60px' }}
                                      transition={{ delay: 0.5 + idx * 0.1 }}
                                      className="h-2 bg-gradient-to-r from-primary-400 to-primary-600 rounded-full"
                                      style={{
                                        width: `${Math.min((value as number) * 60, 60)}px`,
                                      }}
                                    />
                                    <span className="text-sm font-semibold text-gray-900 dark:text-white ml-2 w-12 text-right">
                                      {((value as number) * 100).toFixed(0)}%
                                    </span>
                                  </div>
                                )
                              )}
                            </motion.div>
                          )}
                        </div>
                      </div>
                    </div>
                  </Card>

                  {/* Resume Fields Card */}
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                  >
                    <Card>
                      <div className="p-6">
                        <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
                          <FileText className="w-5 h-5 text-primary-600" />
                          Extracted Information
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          {/* Name */}
                          {analysis.fields.name && (
                            <motion.div
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: 0.25 }}
                            >
                              <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                                Name
                              </p>
                              <p className="text-lg font-semibold text-gray-900 dark:text-white">
                                {analysis.fields.name}
                              </p>
                            </motion.div>
                          )}

                          {/* Experience */}
                          <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.3 }}
                          >
                            <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                              Total Experience
                            </p>
                            <p className="text-lg font-semibold text-gray-900 dark:text-white">
                              {analysis.fields.total_experience_years} years
                            </p>
                          </motion.div>

                          {/* Education */}
                          <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.35 }}
                          >
                            <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                              Education Level
                            </p>
                            <p className="text-lg font-semibold text-gray-900 dark:text-white">
                              {educationLevelMap[analysis.fields.education_level as keyof typeof educationLevelMap]}
                            </p>
                          </motion.div>

                          {/* Email */}
                          {analysis.fields.emails.length > 0 && (
                            <motion.div
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: 0.4 }}
                            >
                              <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                                Email
                              </p>
                              <p className="text-sm font-semibold text-gray-900 dark:text-white break-all">
                                {analysis.fields.emails[0]}
                              </p>
                            </motion.div>
                          )}

                          {/* Phone */}
                          {analysis.fields.phones.length > 0 && (
                            <motion.div
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: 0.45 }}
                            >
                              <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                                Phone
                              </p>
                              <p className="text-lg font-semibold text-gray-900 dark:text-white">
                                {analysis.fields.phones[0]}
                              </p>
                            </motion.div>
                          )}
                        </div>
                      </div>
                    </Card>
                  </motion.div>

                  {/* Skills Card */}
                  {analysis.fields.skills.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.3 }}
                    >
                      <Card>
                        <div className="p-6">
                          <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                            <BookOpen className="w-5 h-5 text-primary-600" />
                            Identified Skills
                          </h3>
                          <div className="flex flex-wrap gap-3">
                            {analysis.fields.skills.map((skill, idx) => (
                              <motion.div
                                key={skill}
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.3 + idx * 0.05 }}
                                className="px-4 py-2 bg-gradient-to-r from-primary-50 to-primary-100 dark:from-primary-900/30 dark:to-primary-800/30 border border-primary-200 dark:border-primary-700 rounded-full"
                              >
                                <span className="text-sm font-semibold text-primary-700 dark:text-primary-300">
                                  {skill}
                                </span>
                              </motion.div>
                            ))}
                          </div>
                        </div>
                      </Card>
                    </motion.div>
                  )}

                  {/* Missing Skills Card */}
                  {analysis.skill_gaps.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.4 }}
                    >
                      <Card>
                        <div className="p-6">
                          <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                            <AlertCircle className="w-5 h-5 text-orange-500" />
                            Skills Gap
                          </h3>
                          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                            These skills are required for the position but missing from your resume:
                          </p>
                          <div className="flex flex-wrap gap-3">
                            {analysis.skill_gaps.map((skill, idx) => (
                              <motion.div
                                key={skill}
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.4 + idx * 0.05 }}
                                className="px-4 py-2 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-full"
                              >
                                <span className="text-sm font-semibold text-orange-700 dark:text-orange-400">
                                  {skill}
                                </span>
                              </motion.div>
                            ))}
                          </div>
                        </div>
                      </Card>
                    </motion.div>
                  )}

                  {/* Recommendations Card */}
                  {analysis.recommendations.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.5 }}
                    >
                      <Card>
                        <div className="p-6">
                          <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                            <TrendingUp className="w-5 h-5 text-green-500" />
                            Recommendations
                          </h3>
                          <ul className="space-y-3">
                            {analysis.recommendations.map((rec, idx) => (
                              <motion.li
                                key={idx}
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: 0.5 + idx * 0.1 }}
                                className="flex gap-3 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg"
                              >
                                <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                                <p className="text-sm text-gray-700 dark:text-gray-300">
                                  {rec}
                                </p>
                              </motion.li>
                            ))}
                          </ul>
                        </div>
                      </Card>
                    </motion.div>
                  )}

                  {/* YouTube Learning Resources Card */}
                  {analysis.youtube_resources && analysis.youtube_resources.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.6 }}
                    >
                      <Card>
                        <div className="p-6">
                          <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                            <Youtube className="w-5 h-5 text-red-500" />
                            Learning Resources
                          </h3>
                          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                            YouTube tutorials to help you develop missing skills:
                          </p>
                          <div className="space-y-3">
                            {analysis.youtube_resources.map((resource, idx) => (
                              <motion.a
                                key={idx}
                                href={resource.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: 0.6 + idx * 0.08 }}
                                whileHover={{ x: 4 }}
                                className="flex items-start gap-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg hover:shadow-md transition-all group"
                              >
                                <div className="flex-shrink-0 mt-1">
                                  <div className="flex items-center justify-center w-6 h-6 rounded bg-red-500 text-white">
                                    <Youtube className="w-4 h-4" />
                                  </div>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <h4 className="font-medium text-gray-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 line-clamp-2">
                                    {resource.title}
                                  </h4>
                                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 truncate">
                                    {resource.url}
                                  </p>
                                </div>
                                <ExternalLink className="w-4 h-4 text-gray-400 group-hover:text-primary-600 dark:group-hover:text-primary-400 flex-shrink-0 mt-0.5" />
                              </motion.a>
                            ))}
                          </div>
                        </div>
                      </Card>
                    </motion.div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default ResumeAnalytics;
