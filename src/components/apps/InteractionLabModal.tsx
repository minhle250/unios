/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Sparkles, CheckCircle2, XCircle, ArrowRight } from 'lucide-react';

interface InteractionLabModalProps {
  courseId: string;
  onClose: () => void;
}

export const InteractionLabModal: React.FC<InteractionLabModalProps> = ({ courseId, onClose }) => {
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const question = {
    prompt: "What does this Python loop print? \n\ntot = 0\nfor i in range(1, 5):\n    if i % 2 == 0:\n        tot += i\nprint(tot)",
    options: ["4", "6", "10", "12"],
    answer: 1, // index of "6" (i=2, 4 -> tot = 6)
    explanation: "The loop iterates i from 1 to 4. Even numbers are 2 and 4. Sum = 2 + 4 = 6."
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-lg glass-panel rounded-2xl shadow-2xl border border-slate-700 p-6 space-y-6 text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2 text-sky-400 font-semibold text-sm">
            <Sparkles className="w-4 h-4" />
            <span>Interactive Learning Lab — {courseId}</span>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">✕</button>
        </div>

        <div className="space-y-4">
          <div className="bg-slate-950/80 p-4 rounded-xl border border-slate-800 font-mono text-xs whitespace-pre-line text-sky-300">
            {question.prompt}
          </div>

          <div className="space-y-2">
            {question.options.map((opt, idx) => {
              const isSelected = selectedOption === idx;
              const isCorrect = idx === question.answer;
              let btnStyle = 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-700';
              if (submitted) {
                if (isCorrect) btnStyle = 'bg-emerald-500/20 border-emerald-500 text-emerald-300';
                else if (isSelected && !isCorrect) btnStyle = 'bg-red-500/20 border-red-500 text-red-300';
              } else if (isSelected) {
                btnStyle = 'bg-sky-500/20 border-sky-500 text-sky-300';
              }

              return (
                <button
                  key={idx}
                  onClick={() => !submitted && setSelectedOption(idx)}
                  className={`w-full text-left p-3.5 rounded-xl border text-xs font-medium transition-all ${btnStyle}`}
                >
                  <span>{String.fromCharCode(65 + idx)}. {opt}</span>
                </button>
              );
            })}
          </div>

          {submitted && (
            <div className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${selectedOption === question.answer ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200' : 'bg-red-500/10 border-red-500/30 text-red-200'}`}>
              {selectedOption === question.answer ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> : <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />}
              <div>
                <p className="font-semibold">{selectedOption === question.answer ? 'Correct Answer!' : 'Incorrect Answer.'}</p>
                <p className="text-[11px] text-slate-300 mt-0.5">{question.explanation}</p>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end pt-3 border-t border-slate-800">
          {!submitted ? (
            <button
              onClick={() => selectedOption !== null && setSubmitted(true)}
              disabled={selectedOption === null}
              className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-semibold shadow-md transition-colors"
            >
              Submit Answer
            </button>
          ) : (
            <button
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-colors"
            >
              Close Lab
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
