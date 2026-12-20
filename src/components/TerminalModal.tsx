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
    <div className="fixed inset-0 z-50 bg-[#1A1523]/55 dark:bg-[#0D0B14]/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="bg-[#13101C] border border-[#B79AFF]/25 rounded-2xl w-full max-w-4xl h-[85vh] flex flex-col shadow-2xl overflow-hidden text-[#F7F5FC]">
        {/* Header */}
        <div className="px-4 py-3 bg-[#1C172B] border-b border-[#B79AFF]/20 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#FFB347]/15 border border-[#FFB347]/35 flex items-center justify-center text-[#FFB347]">
              <Terminal className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-[#F7F5FC]">Access Terminal — {bot.name}</span>
                <Badge variant="outline" className="text-[10px] bg-[#B79AFF]/15 text-[#D9C5FF] border-[#B79AFF]/30 uppercase">
                  {bot.language}
                </Badge>
              </div>
              <p className="text-[11px] text-[#A9A2BE]">Interaktiv Linux qobiq va buyruqlar satri</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setLogs([])}
              className="h-8 text-xs border-[#B79AFF]/25 bg-[#13101C] text-[#D9C5FF] hover:bg-[#231E36]"
            >
              Tozalash
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={onClose}
              className="h-8 w-8 p-0 text-[#A9A2BE] hover:text-[#F7F5FC] hover:bg-[#231E36]"
            >
              ✕
            </Button>
          </div>
        </div>

        {/* Terminal Screen */}
        <div className="flex-1 bg-[#13101C] p-4 font-mono text-xs overflow-y-auto space-y-2 selection:bg-[#FFB347] selection:text-[#1A1523]">
          {logs.map((log, i) => (
            <div key={i} className={`whitespace-pre-wrap leading-relaxed ${
              log.type === 'input' ? 'text-[#FFB347] font-semibold' :
              log.type === 'error' ? 'text-rose-400' :
              log.type === 'system' ? 'text-[#C9AEFF]' : 'text-[#F7F5FC]'
            }`}>
              {log.text}
            </div>
          ))}
          <div ref={terminalEndRef} />
        </div>

        {/* Command Input Bar */}
        <form onSubmit={handleSendCommand} className="p-3 bg-[#1C172B] border-t border-[#B79AFF]/20 flex items-center gap-2 shrink-0">
          <span className="text-[#FFB347] font-mono font-bold pl-2">$</span>
          <input
            type="text"
            placeholder="Buyruqni kiriting (masalan: pip list, ls -la, python main.py)..."
            value={command}
            onChange={e => setCommand(e.target.value)}
            disabled={isExecuting}
            className="flex-1 bg-transparent text-xs font-mono text-[#F7F5FC] focus:outline-none placeholder:text-[#A9A2BE]/60"
            autoFocus
          />
          <Button type="submit" size="sm" disabled={isExecuting || !command.trim()} className="bg-[#FFB347] hover:bg-[#FFC76B] text-[#1A1523] font-bold text-xs h-8 px-3 gap-1">
            <Send className="w-3.5 h-3.5" />
            <span>Yuborish</span>
          </Button>
        </form>
      </div>
    </div>
  );
};
