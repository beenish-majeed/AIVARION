import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  CheckCircle2,
  XCircle,
  ArrowRight,
  RotateCcw,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { QuizQuestion, QuizAttempt } from '../../types';
import {
  generateQuizQuestion,
  recordQuizAttempt,
  getQuizStats,
} from '../../services/quizService';

export const LearnView: React.FC = () => {
  const [topic, setTopic] = useState('');
  const [topicError, setTopicError] = useState<string | null>(null);
  const [quizStarted, setQuizStarted] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState<QuizQuestion | null>(null);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [currentAttempt, setCurrentAttempt] = useState<QuizAttempt | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [stats, setStats] = useState<{
    totalAttempts: number;
    correctCount: number;
    accuracyRate: number;
    history: QuizAttempt[];
  }>({
    totalAttempts: 0,
    correctCount: 0,
    accuracyRate: 0,
    history: [],
  });

  const refreshStats = async () => {
    const s = await getQuizStats();
    setStats(s);
  };

  useEffect(() => {
    refreshStats();
  }, []);

  const loadNewQuestion = async (selectedTopic: string) => {
    const cleanTopic = selectedTopic.trim();
    if (!cleanTopic) {
      setTopicError('Please enter a topic to start the quiz.');
      return;
    }
    setIsLoading(true);
    setLoadError(null);
    setSelectedOption(null);
    setIsAnswered(false);
    setCurrentAttempt(null);

    try {
      const q = await generateQuizQuestion(cleanTopic);
      setCurrentQuestion(q);
    } catch {
      setLoadError('Failed to generate quiz question. Please click retry.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartQuiz = () => {
    const cleanTopic = topic.trim();
    if (!cleanTopic) {
      setTopicError('Please enter a topic to start the quiz.');
      return;
    }
    setTopicError(null);
    setQuizStarted(true);
    loadNewQuestion(cleanTopic);
  };

  const handleSelectOption = async (idx: number) => {
    if (selectedOption !== null || !currentQuestion || isAnswered) return;
    setSelectedOption(idx);
    setIsAnswered(true);

    // Strict equality with correct index; model never grades
    const attempt = await recordQuizAttempt(currentQuestion, idx);
    setCurrentAttempt(attempt);
    await refreshStats();
  };

  const handleNextQuestion = () => {
    loadNewQuestion(topic);
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-zinc-50 dark:bg-[#0B0B0B] text-zinc-900 dark:text-white overflow-y-auto p-4 sm:p-8 transition-colors duration-300">
      <div className="max-w-2xl mx-auto w-full space-y-6">
        {/* Stats Row */}
        <div className="flex items-center justify-between p-5 rounded-2xl bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 shadow-sm">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-emerald-700 dark:text-[#D4FF3F]" />
            <h1 className="text-xl font-bold text-zinc-900 dark:text-white font-display">Quiz</h1>
          </div>

          <div className="flex items-center gap-6">
            <div className="text-center">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Completed</div>
              <div className="text-lg font-bold text-zinc-900 dark:text-white font-mono">{stats.totalAttempts}</div>
            </div>
            <div className="text-center">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Correct</div>
              <div className="text-lg font-bold text-emerald-700 dark:text-[#D4FF3F] font-mono">{stats.correctCount}</div>
            </div>
            <div className="text-center">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Accuracy</div>
              <div className="text-lg font-bold text-[#FF2DA8] font-mono">
                {stats.totalAttempts > 0 ? Math.round((stats.correctCount / stats.totalAttempts) * 100) : 0}%
              </div>
            </div>
          </div>
        </div>

        {/* Start Screen */}
        {!quizStarted && (
          <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#141416] border border-zinc-200 dark:border-zinc-800 shadow-xl space-y-5">
            <div className="space-y-2">
              <label htmlFor="quiz-topic-input" className="block text-sm font-semibold text-zinc-900 dark:text-white">
                What do you want to learn?
              </label>
              <input
                id="quiz-topic-input"
                type="text"
                value={topic}
                onChange={(e) => {
                  setTopic(e.target.value);
                  if (topicError) setTopicError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleStartQuiz();
                  }
                }}
                placeholder="e.g. photosynthesis, Python loops, fractions"
                className="w-full bg-zinc-50 dark:bg-[#18181B] text-zinc-900 dark:text-white placeholder-zinc-400 rounded-xl px-4 py-3 text-sm border border-zinc-200 dark:border-zinc-700 focus:outline-none focus:ring-2 focus:ring-[#FF2DA8]"
              />
              {topicError && (
                <p className="text-xs text-red-500 font-medium" role="alert">
                  {topicError}
                </p>
              )}
            </div>
            <button
              onClick={handleStartQuiz}
              disabled={isLoading}
              className="w-full py-3 rounded-full bg-[#FF2DA8] hover:bg-[#E02094] disabled:opacity-40 text-white font-semibold text-sm transition-all shadow-md shadow-[#FF2DA8]/20"
            >
              Start
            </button>
          </div>
        )}

        {/* Loading State */}
        {quizStarted && isLoading && (
          <div className="p-16 rounded-2xl bg-white dark:bg-[#141416] border border-zinc-200 dark:border-zinc-800 flex flex-col items-center justify-center text-center space-y-3 shadow-sm">
            <Loader2 className="w-8 h-8 animate-spin text-[#FF2DA8]" />
            <div className="text-sm font-medium text-zinc-900 dark:text-white">Generating question...</div>
          </div>
        )}

        {/* Error State */}
        {quizStarted && loadError && (
          <div className="p-6 rounded-2xl bg-red-950/30 border border-red-800 text-center space-y-4">
            <AlertCircle className="w-8 h-8 text-red-400 mx-auto" />
            <p className="text-sm text-red-200">{loadError}</p>
            <button
              onClick={() => loadNewQuestion(topic)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-red-800 hover:bg-red-700 text-white text-xs font-semibold transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* Active Question View */}
        {quizStarted && !isLoading && !loadError && currentQuestion && (
          <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#141416] border border-zinc-200 dark:border-zinc-800 shadow-xl space-y-6">
            <h2 className="text-lg sm:text-xl font-bold text-zinc-900 dark:text-white leading-relaxed">
              {currentQuestion.question}
            </h2>

            {/* Options */}
            <div className="space-y-3">
              {currentQuestion.options.map((opt, idx) => {
                const isSelected = selectedOption === idx;
                let optionStyle =
                  'bg-zinc-50 dark:bg-zinc-900/80 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 text-zinc-800 dark:text-zinc-200';

                if (isAnswered) {
                  if (idx === currentQuestion.correctIndex) {
                    optionStyle = 'bg-emerald-50 border-emerald-600 text-emerald-900 dark:bg-[#D4FF3F]/15 dark:border-[#D4FF3F] dark:text-[#D4FF3F] font-semibold';
                  } else if (isSelected && !currentAttempt?.isCorrect) {
                    optionStyle = 'bg-red-50 dark:bg-red-950/40 border-red-500 text-red-700 dark:text-red-200';
                  } else {
                    optionStyle = 'bg-zinc-100 dark:bg-zinc-950/50 border-zinc-200 dark:border-zinc-800 text-zinc-400 opacity-60';
                  }
                }

                return (
                  <button
                    key={idx}
                    disabled={isAnswered}
                    onClick={() => handleSelectOption(idx)}
                    className={`w-full text-left p-4 rounded-xl border text-sm font-medium transition-all duration-200 flex items-center justify-between focus:outline-none focus:ring-1 focus:ring-[#FF2DA8] ${optionStyle}`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-xs font-mono flex items-center justify-center shrink-0">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span>{opt}</span>
                    </div>

                    {isAnswered && idx === currentQuestion.correctIndex && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-[#D4FF3F] shrink-0" />
                    )}
                    {isAnswered && isSelected && !currentAttempt?.isCorrect && (
                      <XCircle className="w-5 h-5 text-red-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Correct/Incorrect Feedback & Short Explanation */}
            {isAnswered && currentAttempt && (
              <div
                className={`p-5 rounded-xl border text-sm space-y-2 ${
                  currentAttempt.isCorrect
                    ? 'bg-[#D4FF3F]/10 border-[#D4FF3F]/40 text-zinc-900 dark:text-white'
                    : 'bg-red-950/20 border-red-800/40 text-zinc-900 dark:text-white'
                }`}
                role="status"
                aria-live="polite"
              >
                <div className="flex items-center gap-2 font-semibold">
                  {currentAttempt.isCorrect ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-[#D4FF3F]" />
                      <span className="text-emerald-800 dark:text-[#D4FF3F]">Correct!</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 text-red-400" />
                      <span className="text-red-400">Incorrect.</span>
                    </>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  {currentQuestion.explanation}
                </p>
              </div>
            )}

            {/* Next Button */}
            {isAnswered && (
              <div className="pt-2 flex justify-end">
                <button
                  onClick={handleNextQuestion}
                  className="inline-flex items-center gap-2 px-8 py-3 rounded-full bg-[#FF2DA8] hover:bg-[#E02094] text-white font-semibold text-sm transition-all shadow-lg shadow-[#FF2DA8]/20"
                >
                  <span>Next</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default LearnView;
