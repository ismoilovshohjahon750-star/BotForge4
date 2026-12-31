import React, { useState, useEffect, useRef } from 'react';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Input } from './ui/input';
import { Terminal, Send, Play, Square, RefreshCcw, Check, Sparkles } from 'lucide-react';
import { toast } from 'sonner';

interface TerminalModalProps {
  bot: any;
  user: any;
  onClose: () => void;
}

interface CommandLog {
  type: 'input' | 'output' | 'error' | 'system';
  text: string;
}

export const TerminalModal: React.FC<TerminalModalProps> = ({ bot, user, onClose }) => {
  const [command, setCommand] = useState('');
  const [logs, setLogs] = useState<CommandLog[]>([
    { type: 'system', text: `Connected to CloudBot Linux Terminal for bot [${bot.name}] (${bot.language}).` },
    { type: 'system', text: `Type 'help' for available commands, or run python/npm scripts directly.` }
  ]);
  const [isExecuting, setIsExecuting] = useState(false);
  const terminalEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const handleSendCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = command.trim();
    if (!cmd || isExecuting) return;

    if (cmd.toLowerCase() === 'clear') {
      setLogs([]);
      setCommand('');
      return;
    }

    if (cmd.toLowerCase() === 'exit') {
      onClose();
      return;
    }

    setLogs(prev => [...prev, { type: 'input', text: `$ ${cmd}` }]);
    setCommand('');
    setIsExecuting(true);

    try {
      const token = await user?.getIdToken();
      const res = await fetch(`/api/bots/${bot.id}/terminal`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ command: cmd })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Buyruqni bajarib bo'lmadi");
      }

      if (data.output) {
        setLogs(prev => [...prev, { type: 'output', text: data.output }]);
      }
      if (data.error) {
        setLogs(prev => [...prev, { type: 'error', text: data.error }]);
      }
      if (!data.output && !data.error) {
        setLogs(prev => [...prev, { type: 'system', text: 'Command executed successfully (no output).' }]);
      }
    } catch (err: any) {
      setLogs(prev => [...prev, { type: 'error', text: err.message || "Terminal xatoligi" }]);
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#111522]/55 dark:bg-[#111522]/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="bg-[#111522] border border-[#536684]/25 rounded-2xl w-full max-w-4xl h-[85vh] flex flex-col shadow-2xl overflow-hidden text-[#DCE3EF]">
        {/* Header */}
        <div className="px-4 py-3 bg-[#1E263B] border-b border-[#536684]/20 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#98A9C4]/15 border border-[#98A9C4]/35 flex items-center justify-center text-[#DCE3EF]">
              <Terminal className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-[#DCE3EF]">Access Terminal — {bot.name}</span>
                <Badge variant="outline" className="text-[10px] bg-[#536684]/15 text-[#DCE3EF] border-[#536684]/30 uppercase">
                  {bot.language}
                </Badge>
              </div>
              <p className="text-[11px] text-[#98A9C4]">Interaktiv Linux qobiq va buyruqlar satri</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setLogs([])}
              className="h-8 text-xs border-[#536684]/25 bg-[#111522] text-[#DCE3EF] hover:bg-[#303D59]"
            >
              Tozalash
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={onClose}
              className="h-8 w-8 p-0 text-[#98A9C4] hover:text-[#DCE3EF] hover:bg-[#303D59]"
            >
              ✕
            </Button>
          </div>
        </div>

        {/* Terminal Screen */}
        <div className="flex-1 bg-[#111522] p-4 font-mono text-xs overflow-y-auto space-y-2 selection:bg-[#98A9C4] selection:text-[#111522]">
          {logs.map((log, i) => (
            <div key={i} className={`whitespace-pre-wrap leading-relaxed ${
              log.type === 'input' ? 'text-[#98A9C4] font-semibold' :
              log.type === 'error' ? 'text-rose-400' :
              log.type === 'system' ? 'text-[#98A9C4]' : 'text-[#DCE3EF]'
            }`}>
              {log.text}
            </div>
          ))}
          <div ref={terminalEndRef} />
        </div>

        {/* Command Input Bar */}
        <form onSubmit={handleSendCommand} className="p-3 bg-[#1E263B] border-t border-[#536684]/20 flex items-center gap-2 shrink-0">
          <span className="text-[#98A9C4] font-mono font-bold pl-2">$</span>
          <input
            type="text"
            placeholder="Buyruqni kiriting (masalan: pip list, ls -la, python main.py)..."
            value={command}
            onChange={e => setCommand(e.target.value)}
            disabled={isExecuting}
            className="flex-1 bg-transparent text-xs font-mono text-[#DCE3EF] focus:outline-none placeholder:text-[#98A9C4]/60"
            autoFocus
          />
          <Button type="submit" size="sm" disabled={isExecuting || !command.trim()} className="bg-[#DCE3EF] hover:bg-[#98A9C4] text-[#111522] font-bold text-xs h-8 px-3 gap-1">
            <Send className="w-3.5 h-3.5" />
            <span>Yuborish</span>
          </Button>
        </form>
      </div>
    </div>
  );
};
