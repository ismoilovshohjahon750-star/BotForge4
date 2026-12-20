import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { 
  Users, 
  Globe, 
  ShieldCheck, 
  Network, 
  Cpu, 
  Server, 
  Bot, 
  Activity, 
  ArrowDown, 
  ArrowRight, 
  Zap, 
  CheckCircle2, 
  Sparkles,
  Info,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

interface ArchitectureDiagramProps {
  onlineNodesCount?: number;
  totalNodesCount?: number;
}

export const ArchitectureDiagram: React.FC<ArchitectureDiagramProps> = ({
  onlineNodesCount = 3,
  totalNodesCount = 3,
}) => {
  const [showFullExplanation, setShowFullExplanation] = useState(false);
  const [activeStep, setActiveStep] = useState<number | null>(null);

  const steps = [
    {
      id: 1,
      title: "1. Foydalanuvchilar va Kirish Nuqtasi (Cloudflare DNS & Edge)",
      badge: "Xavfsizlik & Tezlik",
      desc: "Mijozlarning (Telegram / Web) so'rovlari birinchi navbatda Cloudflare DDoS himoyasi va eng yaqin Edge tarmoq orqali qabul qilinadi.",
      color: "bg-[#F2ECFF]/70 dark:bg-[#1C172B] border-[#B79AFF]/35 text-[#5B3CC4] dark:text-[#D9C5FF]"
    },
    {
      id: 2,
      title: "2. CloudBot Load Balancer (Yuklama Balanseri)",
      badge: "Single Entry Point",
      desc: "NGINX / HAProxy mexanizmi orqali so'rovlar qabul qilinadi va Health Checker orqali faqat sog'lom (ONLINE) serverlarga taqsimlanadi.",
      color: "bg-card border-border text-[#5B3CC4] dark:text-[#D9C5FF]"
    },
    {
      id: 3,
      title: "3. Master Controller (Control Plane & Telemetriya)",
      badge: "Tizim Miyaasi",
      desc: "CPU/RAM yuklamasini doimiy o'lchaydi, botlarni avtomatik tegishli tugunga deploy qiladi va klaster salomatligini tekshiradi.",
      color: "bg-[#FFF9ED] dark:bg-[#1D1820] border-[#FFB347]/40 text-[#B45309] dark:text-[#FFD895]"
    },
    {
      id: 4,
      title: "4. Worker Nodes (Botlarni Yurgizuvchi Serverlar)",
      badge: "Weighted Round-Robin",
      desc: "SG HighPerf (3x yuklama vazni, 2 vCPU / 2048 MB RAM), US Bot1 (1x vazn) hamda GB London Express Render (1x vazn) tugunlari botlarni 24/7 uzluksiz yurgizadi.",
      color: "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400"
    }
  ];

  return (
    <Card className="saas-card rounded-2xl border-[#B79AFF]/35 overflow-hidden" id="architecture-diagram-card">
      <CardHeader className="border-b border-border pb-4 bg-secondary/40 dark:bg-[#1C172B]/60">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#F2ECFF] dark:bg-[#B79AFF]/15 border border-[#B79AFF]/35 text-[#5B3CC4] dark:text-[#D9C5FF] shrink-0">
              <Network className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-base sm:text-lg font-bold flex items-center gap-2 flex-wrap text-foreground">
                <span>CloudBot Infratuzilmasi: Botlarni Boshqarish Tizimi</span>
                <Badge className="bg-[#F2ECFF] dark:bg-[#B79AFF]/15 text-[#5B3CC4] dark:text-[#D9C5FF] border-[#B79AFF]/35 text-[10px] font-mono font-bold tracking-wider">
                  Klaster Arxitekturasi
                </Badge>
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Foydalanuvchi so'rovlaridan tortib, uzoq serverlarda botlarning yurgizilishigacha bo'lgan to'liq yo'l xaritasi
              </CardDescription>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowFullExplanation(!showFullExplanation)}
            className="text-xs gap-1.5 h-8 border-[#B79AFF]/40 text-[#5B3CC4] dark:text-[#D9C5FF] hover:bg-[#F2ECFF] dark:hover:bg-[#B79AFF]/15 self-start sm:self-auto shrink-0"
            id="btn-toggle-architecture-guide"
          >
            <Info className="w-3.5 h-3.5" />
            {showFullExplanation ? "Tushuntirishni yashirish" : "Sxema tushuntirishi"}
            {showFullExplanation ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-6 space-y-6">
        {/* INTERACTIVE VISUAL ARCHITECTURE SCHEME */}
        <div className="relative rounded-2xl border border-border bg-[#F2ECFF]/45 dark:bg-[#13101C]/90 p-4 sm:p-6 overflow-x-auto" id="visual-architecture-map">
          
          <div className="min-w-[700px] flex flex-col items-center space-y-5 relative z-10">

            {/* LEVEL 1: CLIENTS & INTERNET */}
            <div className="w-full flex flex-col items-center">
              {/* Users Box */}
              <div 
                onClick={() => setActiveStep(activeStep === 1 ? null : 1)}
                className={`cursor-pointer transition-all duration-200 px-6 py-2.5 rounded-2xl bg-card border ${activeStep === 1 ? 'border-[#B79AFF] ring-2 ring-[#B79AFF]/30 shadow-lg' : 'border-border hover:border-[#B79AFF]/60'} flex items-center gap-3 shadow-xs`}
              >
                <div className="p-1.5 rounded-lg bg-[#F2ECFF] dark:bg-[#B79AFF]/15 text-[#5B3CC4] dark:text-[#D9C5FF]">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-foreground uppercase tracking-wider">Mijozlar / Userlar</span>
                  <span className="text-[11px] text-muted-foreground ml-2">(Telegram / Web so'rovlar)</span>
                </div>
              </div>

              {/* Connecting arrows */}
              <div className="flex justify-center my-2 text-[#5B3CC4] dark:text-[#D9C5FF] animate-pulse">
                <ArrowDown className="w-4 h-4" />
              </div>

              {/* Cloudflare Edge Box */}
              <div 
                onClick={() => setActiveStep(activeStep === 1 ? null : 1)}
                className={`cursor-pointer transition-all duration-200 w-full max-w-xl p-3.5 rounded-xl bg-card border ${activeStep === 1 ? 'border-[#B79AFF] ring-2 ring-[#B79AFF]/30 shadow-lg' : 'border-[#B79AFF]/35 hover:border-[#B79AFF]'} flex items-center justify-between gap-4 shadow-xs`}
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-[#F2ECFF] dark:bg-[#B79AFF]/15 text-[#5B3CC4] dark:text-[#D9C5FF] shrink-0">
                    <Globe className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-foreground flex items-center gap-2">
                      <span>INTERNET (Cloudflare DNS / Edge Network)</span>
                      <ShieldCheck className="w-3.5 h-3.5 text-[#5B3CC4] dark:text-[#D9C5FF]" />
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      DDoS himoyasi, TLS/SSL shifrlash va global eng yaqin nuqtadan tezkor yetkazib berish
                    </p>
                  </div>
                </div>
                <Badge className="bg-[#F2ECFF] dark:bg-[#B79AFF]/15 text-[#5B3CC4] dark:text-[#D9C5FF] border-[#B79AFF]/35 text-[10px] shrink-0 font-mono">
                  DDoS Protected
                </Badge>
              </div>

              {/* Connecting arrow */}
              <div className="flex justify-center my-2 text-[#5B3CC4] dark:text-[#D9C5FF]">
                <ArrowDown className="w-4 h-4" />
              </div>
            </div>

            {/* LEVEL 2 & 3 & 4: LOAD BALANCER -> MASTER CONTROLLER + WORKER NODES */}
            <div className="w-full grid grid-cols-12 gap-5 items-stretch">
              
              {/* LEFT & CENTER: LOAD BALANCER & MASTER CONTROLLER */}
              <div className="col-span-7 flex flex-col space-y-4">
                
                {/* LOAD BALANCER BOX */}
                <div 
                  onClick={() => setActiveStep(activeStep === 2 ? null : 2)}
                  className={`cursor-pointer transition-all duration-200 p-4 rounded-xl bg-card border shadow-xs ${activeStep === 2 ? 'border-[#B79AFF] ring-2 ring-[#B79AFF]/30 shadow-lg' : 'border-border hover:border-[#B79AFF]/60'} relative`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-lg bg-[#F2ECFF] dark:bg-[#B79AFF]/15 text-[#5B3CC4] dark:text-[#D9C5FF] shrink-0">
                        <Network className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                          <span>[CLOUDBOT LOAD BALANCER]</span>
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                        </h4>
                        <span className="text-[11px] text-muted-foreground">Trafik yo'naltiruvchi & Yuklama muvozanatchisi</span>
                      </div>
                    </div>
                    <Badge className="bg-[#F2ECFF] dark:bg-[#B79AFF]/15 text-[#5B3CC4] dark:text-[#D9C5FF] border-[#B79AFF]/35 text-[10px] font-mono">
                      Weighted Round-Robin
                    </Badge>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-muted-foreground border-t border-border pt-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#B79AFF]"></span>
                      <span>Single Entry Point (NGINX/HAProxy)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#B79AFF]"></span>
                      <span>Traffic Manager & Health Checker</span>
                    </div>
                  </div>
                </div>

                {/* Arrow from LB to Controller */}
                <div className="flex items-center justify-center text-[#B45309] dark:text-[#FFD895]">
                  <ArrowDown className="w-4 h-4" />
                </div>

                {/* MASTER CONTROLLER BOX */}
                <div 
                  onClick={() => setActiveStep(activeStep === 3 ? null : 3)}
                  className={`cursor-pointer transition-all duration-200 p-4 rounded-xl saas-card-warm border ${activeStep === 3 ? 'border-[#FFB347] ring-2 ring-[#FFB347]/35 shadow-lg' : 'border-[#FFB347]/40 hover:border-[#FFB347]'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-lg bg-[#FFB347]/20 text-[#B45309] dark:text-[#FFD895] shrink-0">
                        <Cpu className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                          <span>[MASTER CONTROLLER]</span>
                          <span className="text-[10px] text-[#B45309] dark:text-[#FFD895] font-mono font-normal">(Tizim Miyaasi)</span>
                        </h4>
                        <span className="text-[11px] text-muted-foreground">Control Plane & Telemetry Engine</span>
                      </div>
                    </div>
                    <Badge className="bg-[#FFB347]/20 text-[#B45309] dark:text-[#FFD895] border-[#FFB347]/40 text-[10px] font-mono">
                      Auto-Deploy
                    </Badge>
                  </div>

                  <div className="mt-3 space-y-1.5 text-[11px] text-muted-foreground border-t border-border/60 pt-2.5">
                    <div className="flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FFD895]" />
                      <span>CPU / RAM Telemetriya & Jonli resurs nazorati</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Bot className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FFD895]" />
                      <span>Botlarni avto-deploy qilish va taqsimlash</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FFD895]" />
                      <span>Node Health Monitoring & Failover boshqaruvi</span>
                    </div>
                  </div>
                </div>

              </div>

              {/* RIGHT: WORKER NODES */}
              <div 
                onClick={() => setActiveStep(activeStep === 4 ? null : 4)}
                className={`col-span-5 cursor-pointer transition-all duration-200 p-4 rounded-xl bg-card border shadow-xs ${activeStep === 4 ? 'border-emerald-500 ring-2 ring-emerald-500/30 shadow-lg' : 'border-emerald-500/35 hover:border-emerald-500/60'} flex flex-col justify-between`}
              >
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-border">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                        <Server className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-foreground flex items-center gap-1">
                          <span>[WORKER NODES]</span>
                          <span className="text-xs">🤖🤖</span>
                        </h4>
                        <span className="text-[10px] text-muted-foreground">Botlarni yurgizuvchi serverlar</span>
                      </div>
                    </div>
                    <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[10px] tabular-nums">
                      {onlineNodesCount} / {totalNodesCount} ONLINE
                    </Badge>
                  </div>

                  {/* Worker Node 1: SG HighPerf */}
                  <div className="mt-3 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 hover:border-emerald-500/50 transition-all space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm">🇸🇬</span>
                        <span className="text-xs font-bold text-foreground">SG HighPerf</span>
                      </div>
                      <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[9px] py-0">
                        ONLINE
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground tabular-nums">
                      <span>2 vCPU / 2048 MB RAM</span>
                      <span className="font-bold text-[#5B3CC4] dark:text-[#D9C5FF]">Yuklama vazni: 3x</span>
                    </div>
                  </div>

                  {/* Worker Node 2: US Bot1 */}
                  <div className="mt-2 p-2.5 rounded-lg bg-muted/40 border border-border hover:border-[#B79AFF]/50 transition-all space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm">🇺🇸</span>
                        <span className="text-xs font-bold text-foreground">US Bot1</span>
                      </div>
                      <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[9px] py-0">
                        ONLINE
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground tabular-nums">
                      <span>0.1 vCPU / 512 MB RAM</span>
                      <span className="text-muted-foreground font-medium">Yuklama vazni: 1x</span>
                    </div>
                  </div>

                  {/* Worker Node 3: GB London Express (Render) */}
                  <div className="mt-2 p-2.5 rounded-lg bg-[#F2ECFF]/70 dark:bg-[#1C172B] border border-[#B79AFF]/35 hover:border-[#B79AFF] transition-all space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm">🇬🇧</span>
                        <span className="text-xs font-bold text-foreground">GB London (Render Express)</span>
                      </div>
                      <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[9px] py-0">
                        ONLINE
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground tabular-nums">
                      <span className="font-mono text-[#5B3CC4] dark:text-[#D9C5FF]">cloudsrv-in3u.onrender.com</span>
                      <span className="text-[#5B3CC4] dark:text-[#D9C5FF] font-medium">Yuklama vazni: 1x</span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-border text-[10px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  <span>Kuchli serverlarga ko'proq yuklama taqsimlanadi</span>
                </div>
              </div>

            </div>

          </div>
        </div>

        {/* DETAILED ACCORDION / EXPLANATION STEPS */}
        {showFullExplanation && (
          <div className="space-y-3 pt-2 animate-in fade-in-50 duration-200">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FFD895]" />
              Infratuzilma Bo'g'inlarining Batafsil Vazifalari
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {steps.map((step) => (
                <div 
                  key={step.id} 
                  className={`p-3.5 rounded-xl border ${step.color} transition-all space-y-1.5`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h5 className="text-xs font-bold text-foreground">{step.title}</h5>
                    <Badge variant="outline" className="text-[10px] font-mono">
                      {step.badge}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              ))}
            </div>

            <div className="p-3.5 rounded-xl bg-[#F2ECFF]/80 dark:bg-[#1C172B] border border-[#B79AFF]/35 text-xs text-foreground leading-relaxed flex items-start gap-2.5">
              <Zap className="w-4 h-4 text-[#5B3CC4] dark:text-[#D9C5FF] shrink-0 mt-0.5" />
              <span>
                <strong>Xulosa:</strong> Ushbu infratuzilma yuqori samaradorlik va ishonchlilikni ta'minlaydi. Load Balancer yuklamani taqsimlaydi, Master Controller tizimning sog'lig'ini va botlarni deploy qilishni nazorat qiladi, Worker Node'lar esa botlarning o'zini uzluksiz yurgizadi.
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
