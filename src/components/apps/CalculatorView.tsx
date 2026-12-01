/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Calculator, ExternalLink, History } from 'lucide-react';

export const CalculatorView: React.FC = () => {
  const [display, setDisplay] = useState('0');
  const [history, setHistory] = useState<string[]>([]);

  const handleNum = (val: string) => {
    setDisplay(prev => (prev === '0' ? val : prev + val));
  };

  const handleOp = (op: string) => {
    setDisplay(prev => prev + ' ' + op + ' ');
  };

  const calculate = () => {
    try {
      // Safe evaluation of expression
      const result = eval(display.replace(/×/g, '*').replace(/÷/g, '/'));
      setHistory(prev => [display + ' = ' + result, ...prev.slice(0, 9)]);
      setDisplay(String(result));
    } catch {
      setDisplay('Error');
    }
  };

  return (
    <div className="space-y-6 pb-20 pt-4 max-w-4xl mx-auto animate-in fade-in duration-300">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Academic Scientific Calculator & Formula Pad</h1>
        <p className="text-xs text-slate-400 mt-1">Native calculator with history and direct links to Desmos & Wolfram Alpha</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Calculator Body */}
        <div className="md:col-span-2 glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 text-right">
            <span className="font-mono text-2xl font-bold text-white">{display}</span>
          </div>

          <div className="grid grid-cols-4 gap-2.5">
            {['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '-', '0', '.', '=', '+'].map(btn => (
              <button
                key={btn}
                onClick={() => {
                  if (btn === '=') calculate();
                  else if (['+', '-', '×', '÷'].includes(btn)) handleOp(btn);
                  else handleNum(btn);
                }}
                className={`py-3.5 rounded-xl font-mono text-sm font-semibold transition-colors ${
                  btn === '=' ? 'bg-sky-600 hover:bg-sky-500 text-white col-span-2' :
                  ['+', '-', '×', '÷'].includes(btn) ? 'bg-indigo-600/60 hover:bg-indigo-600 text-white' :
                  'bg-slate-800 hover:bg-slate-700 text-slate-200'
                }`}
              >
                {btn}
              </button>
            ))}
          </div>

          <button
            onClick={() => { setDisplay('0'); }}
            className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 font-semibold transition-colors"
          >
            Clear Calculator
          </button>
        </div>

        {/* History & External Graphing */}
        <div className="space-y-6">
          <div className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-3">
            <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <History className="w-4 h-4 text-sky-400" />
              <span>Calculation History</span>
            </h3>
            <div className="space-y-1.5 font-mono text-xs text-slate-400 max-h-48 overflow-y-auto">
              {history.map((h, i) => (
                <div key={i} className="p-2 rounded bg-slate-900/60">{h}</div>
              ))}
              {history.length === 0 && <p className="text-slate-600 text-center py-4">No recent calculations</p>}
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-3">
            <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider">External Graphing</h3>
            <div className="space-y-2">
              <a
                href="https://www.desmos.com/calculator"
                target="_blank"
                rel="noreferrer"
                className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors"
              >
                <span>Open Desmos Calculator</span>
                <ExternalLink className="w-3.5 h-3.5 text-sky-400" />
              </a>
              <a
                href="https://www.wolframalpha.com"
                target="_blank"
                rel="noreferrer"
                className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors"
              >
                <span>Open Wolfram Alpha</span>
                <ExternalLink className="w-3.5 h-3.5 text-sky-400" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
