import React, { useState, useEffect, useRef } from 'react';
import { 
  Activity, 
  Box, 
  Cpu, 
  Database, 
  Globe, 
  HardDrive, 
  Layers, 
  LayoutDashboard, 
  MessageSquare, 
  Play, 
  RefreshCw, 
  Server, 
  Settings, 
  ShieldCheck, 
  Terminal,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowUpRight,
  Zap
} from 'lucide-react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  AreaChart, 
  Area 
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { ai, DEVOPS_SYSTEM_PROMPT } from '@/src/lib/gemini';

// --- Types ---
interface Tenant {
  id: string;
  name: string;
  subdomain: string;
  schemaName: string;
  plan: 'Starter' | 'Pro' | 'Enterprise';
  region: string;
}

interface ServiceStatus {
  name: string;
  status: 'healthy' | 'warning' | 'error' | 'stopped';
  uptime: string;
  version: string;
  load: number;
}

interface MetricPoint {
  time: string;
  cpu: number;
  memory: number;
  requests: number;
}

interface PipelineStep {
  id: string;
  name: string;
  status: 'pending' | 'running' | 'success' | 'failed';
  duration?: string;
}

// --- Mock Data Generators ---
const generateMetrics = (count: number): MetricPoint[] => {
  const data: MetricPoint[] = [];
  const now = new Date();
  for (let i = count; i >= 0; i--) {
    const time = new Date(now.getTime() - i * 5000);
    data.push({
      time: time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      cpu: Math.floor(Math.random() * 40) + 20,
      memory: Math.floor(Math.random() * 30) + 50,
      requests: Math.floor(Math.random() * 100) + 200,
    });
  }
  return data;
};

// --- Components ---

const StatusBadge = ({ status }: { status: ServiceStatus['status'] }) => {
  const variants = {
    healthy: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
    warning: "bg-amber-500/10 text-amber-500 border-amber-500/20",
    error: "bg-rose-500/10 text-rose-500 border-rose-500/20",
    stopped: "bg-slate-500/10 text-slate-500 border-slate-500/20",
  };
  return (
    <Badge variant="outline" className={cn("font-mono text-[10px] uppercase tracking-wider", variants[status])}>
      {status}
    </Badge>
  );
};

export default function DevOpsDashboard() {
  const [tenants, setTenants] = useState<Tenant[]>([
    { id: 't1', name: 'PropOS Main', subdomain: 'main', schemaName: 'public', plan: 'Enterprise', region: 'us-east-1' },
    { id: 't2', name: 'Acme Corp', subdomain: 'acme', schemaName: 'tenant_acme', plan: 'Pro', region: 'eu-west-1' },
    { id: 't3', name: 'Stark Ind.', subdomain: 'stark', schemaName: 'tenant_stark', plan: 'Starter', region: 'us-west-2' },
  ]);
  const [activeTenant, setActiveTenant] = useState<Tenant>(tenants[0]);
  const [metrics, setMetrics] = useState<MetricPoint[]>(generateMetrics(20));
  const [activeTab, setActiveTab] = useState('overview');
  const [isDeploying, setIsDeploying] = useState(false);
  const [pipelineSteps, setPipelineSteps] = useState<PipelineStep[]>([
    { id: '1', name: 'Lint & Typecheck', status: 'success', duration: '45s' },
    { id: '2', name: 'Unit Tests', status: 'success', duration: '1m 12s' },
    { id: '3', name: 'Build Docker Image', status: 'success', duration: '2m 05s' },
    { id: '4', name: 'Push to Registry', status: 'success', duration: '32s' },
    { id: '5', name: 'Deploy to Staging', status: 'pending' },
  ]);

  // AI Chat State
  const [messages, setMessages] = useState<{ role: 'user' | 'ai'; content: string }[]>([
    { role: 'ai', content: "PropOS System initialized. How can I assist with your infrastructure today?" }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      setMetrics(prev => {
        const next = [...prev.slice(1)];
        const lastTime = new Date();
        next.push({
          time: lastTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          cpu: Math.floor(Math.random() * 40) + 20,
          memory: Math.floor(Math.random() * 30) + 50,
          requests: Math.floor(Math.random() * 100) + 200,
        });
        return next;
      });
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = async () => {
    if (!input.trim() || !ai) return;

    const userMsg = input.trim();
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setInput('');
    setIsTyping(true);

    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `[Tenant: ${activeTenant.name}] ${userMsg}`,
        config: {
          systemInstruction: DEVOPS_SYSTEM_PROMPT,
        }
      });
      setMessages(prev => [...prev, { role: 'ai', content: response.text || "I encountered an error processing that request." }]);
    } catch (error) {
      setMessages(prev => [...prev, { role: 'ai', content: "Connection to Gemini API failed. Please check your API key." }]);
    } finally {
      setIsTyping(false);
    }
  };

  const startDeployment = () => {
    setIsDeploying(true);
    setPipelineSteps(prev => prev.map(s => s.id === '5' ? { ...s, status: 'running' } : s));
    
    setTimeout(() => {
      setPipelineSteps(prev => prev.map(s => s.id === '5' ? { ...s, status: 'success', duration: '1m 45s' } : s));
      setIsDeploying(false);
    }, 5000);
  };

  const services: ServiceStatus[] = [
    { name: 'Nginx Proxy', status: 'healthy', uptime: '14d 2h', version: '1.25.3', load: 12 },
    { name: 'Django API', status: 'healthy', uptime: '4d 18h', version: '5.0.1', load: 45 },
    { name: 'PostgreSQL', status: 'healthy', uptime: '45d 6h', version: '16.1', load: 28 },
    { name: 'Redis Cache', status: 'healthy', uptime: '45d 6h', version: '7.2.4', load: 8 },
    { name: 'Celery Worker', status: 'warning', uptime: '2h 15m', version: '5.3.6', load: 88 },
  ];

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-slate-200 font-sans selection:bg-emerald-500/30">
      {/* --- Sidebar --- */}
      <aside className="fixed left-0 top-0 bottom-0 w-64 border-r border-white/5 bg-[#0D0D0E] hidden lg:flex flex-col">
        <div className="p-6 flex items-center gap-3">
          <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(16,185,129,0.4)]">
            <Layers className="text-black w-5 h-5" />
          </div>
          <span className="font-bold text-xl tracking-tight text-white">PropOS</span>
        </div>

        {/* --- Tenant Switcher --- */}
        <div className="px-4 mb-4">
          <div className="bg-white/5 border border-white/10 rounded-xl p-2">
            <p className="text-[10px] text-slate-500 font-mono uppercase tracking-widest px-2 mb-1">Active App</p>
            <select 
              value={activeTenant.id}
              onChange={(e) => {
                const tenant = tenants.find(t => t.id === e.target.value);
                if (tenant) setActiveTenant(tenant);
              }}
              className="w-full bg-transparent text-sm font-semibold text-white focus:outline-none px-2 py-1 cursor-pointer"
            >
              {tenants.map(t => (
                <option key={t.id} value={t.id} className="bg-[#0D0D0E] text-white">
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <nav className="flex-1 px-4 py-4 space-y-1">
          {[
            { id: 'overview', icon: LayoutDashboard, label: 'Overview' },
            { id: 'monitoring', icon: Activity, label: 'Monitoring' },
            { id: 'cicd', icon: RefreshCw, label: 'CI/CD Pipelines' },
            { id: 'infrastructure', icon: Server, label: 'Infrastructure' },
            { id: 'workspaces', icon: Box, label: 'Workspaces' },
            { id: 'assistant', icon: MessageSquare, label: 'AI Assistant' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group",
                activeTab === item.id 
                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" 
                  : "text-slate-400 hover:text-white hover:bg-white/5"
              )}
            >
              <item.icon className={cn("w-5 h-5", activeTab === item.id ? "text-emerald-400" : "group-hover:text-white")} />
              <span className="font-medium">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-white/5">
          <div className="bg-white/5 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-500 font-mono uppercase tracking-widest">Cluster Health</span>
              <span className="text-xs text-emerald-400 font-mono">99.9%</span>
            </div>
            <Progress value={99.9} className="h-1 bg-white/5" />
          </div>
        </div>
      </aside>

      {/* --- Main Content --- */}
      <main className="lg:ml-64 p-4 lg:p-8">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white tracking-tight capitalize">{activeTab.replace('-', ' ')}</h1>
            <p className="text-slate-500 mt-1">
              App: <span className="text-emerald-500/80 font-mono">{activeTenant.subdomain}</span> • 
              Region: <span className="text-slate-400 font-mono">{activeTenant.region}</span>
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex -space-x-2">
              {[1, 2, 3].map(i => (
                <div key={i} className="w-8 h-8 rounded-full border-2 border-[#0A0A0B] bg-slate-800 flex items-center justify-center text-[10px] font-bold">
                  U{i}
                </div>
              ))}
            </div>
            <Separator orientation="vertical" className="h-8 bg-white/10" />
            <button className="p-2 hover:bg-white/5 rounded-lg transition-colors">
              <Settings className="w-5 h-5 text-slate-400" />
            </button>
            <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 gap-1.5 py-1 px-3">
              <ShieldCheck className="w-3.5 h-3.5" />
              Secure
            </Badge>
          </div>
        </header>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {/* --- Overview Tab --- */}
            {activeTab === 'overview' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {/* Stats Cards */}
                {[
                  { label: 'CPU Usage', value: `${metrics[metrics.length-1].cpu}%`, icon: Cpu, color: 'text-blue-400' },
                  { label: 'Memory', value: `${metrics[metrics.length-1].memory}%`, icon: HardDrive, color: 'text-purple-400' },
                  { label: 'Requests/s', value: metrics[metrics.length-1].requests, icon: Zap, color: 'text-amber-400' },
                  { label: 'Active Users', value: '1,284', icon: Globe, color: 'text-emerald-400' },
                ].map((stat, i) => (
                  <Card key={i} className="bg-[#0D0D0E] border-white/5 overflow-hidden group">
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between mb-4">
                        <div className={cn("p-2 rounded-lg bg-white/5", stat.color)}>
                          <stat.icon className="w-5 h-5" />
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition-colors" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm text-slate-500 font-medium">{stat.label}</p>
                        <p className="text-2xl font-bold text-white font-mono">{stat.value}</p>
                      </div>
                    </CardContent>
                  </Card>
                ))}

                {/* Service Status List */}
                <Card className="md:col-span-2 lg:col-span-3 bg-[#0D0D0E] border-white/5">
                  <CardHeader>
                    <CardTitle className="text-lg font-semibold text-white">Service Health</CardTitle>
                    <CardDescription>Real-time status of core infrastructure components</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {services.map((service, i) => (
                        <div key={i} className="flex items-center justify-between p-4 rounded-xl bg-white/[0.02] border border-white/5 hover:bg-white/[0.04] transition-colors">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center">
                              {service.name.includes('DB') || service.name.includes('Postgre') ? <Database className="w-5 h-5 text-blue-400" /> : 
                               service.name.includes('Redis') ? <Zap className="w-5 h-5 text-amber-400" /> :
                               <Server className="w-5 h-5 text-slate-400" />}
                            </div>
                            <div>
                              <p className="font-semibold text-white">{service.name}</p>
                              <p className="text-xs text-slate-500 font-mono">v{service.version} • Uptime: {service.uptime}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-8">
                            <div className="hidden sm:block w-32">
                              <div className="flex justify-between mb-1">
                                <span className="text-[10px] text-slate-500 uppercase">Load</span>
                                <span className="text-[10px] text-slate-400 font-mono">{service.load}%</span>
                              </div>
                              <Progress value={service.load} className="h-1 bg-white/5" />
                            </div>
                            <StatusBadge status={service.status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Recent Logs */}
                <Card className="lg:col-span-1 bg-[#0D0D0E] border-white/5">
                  <CardHeader>
                    <CardTitle className="text-lg font-semibold text-white">System Logs</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ScrollArea className="h-[400px] pr-4">
                      <div className="space-y-4">
                        {[
                          { time: '12:04:22', level: 'INFO', msg: 'Deployment successful: v2.4.1', color: 'text-emerald-400' },
                          { time: '12:02:15', level: 'WARN', msg: 'Celery worker high memory usage', color: 'text-amber-400' },
                          { time: '11:58:40', level: 'INFO', msg: 'Database backup completed', color: 'text-blue-400' },
                          { time: '11:55:12', level: 'INFO', msg: 'Nginx config reloaded', color: 'text-slate-400' },
                          { time: '11:50:05', level: 'ERROR', msg: 'Failed login attempt from 192.168.1.45', color: 'text-rose-400' },
                          { time: '11:45:30', level: 'INFO', msg: 'New user registered: user_882', color: 'text-slate-400' },
                        ].map((log, i) => (
                          <div key={i} className="text-xs font-mono space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="text-slate-600">{log.time}</span>
                              <span className={cn("font-bold", log.color)}>[{log.level}]</span>
                            </div>
                            <p className="text-slate-400 leading-relaxed">{log.msg}</p>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* --- Monitoring Tab --- */}
            {activeTab === 'monitoring' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="bg-[#0D0D0E] border-white/5">
                  <CardHeader>
                    <CardTitle className="text-white">CPU & Memory Usage</CardTitle>
                    <CardDescription>Real-time system resource allocation</CardDescription>
                  </CardHeader>
                  <CardContent className="h-[350px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={metrics}>
                        <defs>
                          <linearGradient id="colorCpu" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                          </linearGradient>
                          <linearGradient id="colorMem" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3}/>
                            <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#ffffff0a" vertical={false} />
                        <XAxis dataKey="time" stroke="#ffffff33" fontSize={10} tickLine={false} axisLine={false} />
                        <YAxis stroke="#ffffff33" fontSize={10} tickLine={false} axisLine={false} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#151619', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                          itemStyle={{ fontSize: '12px' }}
                        />
                        <Area type="monotone" dataKey="cpu" stroke="#10b981" fillOpacity={1} fill="url(#colorCpu)" strokeWidth={2} />
                        <Area type="monotone" dataKey="memory" stroke="#8b5cf6" fillOpacity={1} fill="url(#colorMem)" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card className="bg-[#0D0D0E] border-white/5">
                  <CardHeader>
                    <CardTitle className="text-white">Request Throughput</CardTitle>
                    <CardDescription>Inbound traffic volume (req/s)</CardDescription>
                  </CardHeader>
                  <CardContent className="h-[350px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={metrics}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#ffffff0a" vertical={false} />
                        <XAxis dataKey="time" stroke="#ffffff33" fontSize={10} tickLine={false} axisLine={false} />
                        <YAxis stroke="#ffffff33" fontSize={10} tickLine={false} axisLine={false} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#151619', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                        />
                        <Line type="stepAfter" dataKey="requests" stroke="#f59e0b" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* --- CI/CD Tab --- */}
            {activeTab === 'cicd' && (
              <div className="space-y-6">
                <Card className="bg-[#0D0D0E] border-white/5">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-white">Active Pipeline: <span className="text-emerald-500">main-deploy-v2.4.2</span></CardTitle>
                      <CardDescription>Triggered by youngslim4985 via GitHub Actions</CardDescription>
                    </div>
                    <button 
                      onClick={startDeployment}
                      disabled={isDeploying}
                      className={cn(
                        "flex items-center gap-2 px-6 py-2.5 rounded-xl font-semibold transition-all",
                        isDeploying 
                          ? "bg-white/5 text-slate-500 cursor-not-allowed" 
                          : "bg-emerald-500 text-black hover:bg-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.3)]"
                      )}
                    >
                      {isDeploying ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
                      {isDeploying ? "Deploying..." : "Run Pipeline"}
                    </button>
                  </CardHeader>
                  <CardContent>
                    <div className="relative">
                      <div className="absolute left-8 top-0 bottom-0 w-px bg-white/10" />
                      <div className="space-y-8">
                        {pipelineSteps.map((step, i) => (
                          <div key={step.id} className="relative flex items-center gap-6 pl-4">
                            <div className={cn(
                              "w-8 h-8 rounded-full flex items-center justify-center z-10",
                              step.status === 'success' ? "bg-emerald-500 text-black" :
                              step.status === 'running' ? "bg-blue-500 text-white animate-pulse" :
                              step.status === 'failed' ? "bg-rose-500 text-white" : "bg-slate-800 text-slate-500"
                            )}>
                              {step.status === 'success' ? <CheckCircle2 className="w-5 h-5" /> :
                               step.status === 'running' ? <RefreshCw className="w-5 h-5 animate-spin" /> :
                               step.status === 'failed' ? <XCircle className="w-5 h-5" /> :
                               <Clock className="w-5 h-5" />}
                            </div>
                            <div className="flex-1 p-4 rounded-2xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                              <div>
                                <h4 className="font-semibold text-white">{step.name}</h4>
                                <p className="text-xs text-slate-500 font-mono uppercase tracking-wider">{step.status}</p>
                              </div>
                              {step.duration && (
                                <div className="flex items-center gap-2 text-slate-500 font-mono text-xs">
                                  <Clock className="w-3 h-3" />
                                  {step.duration}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* --- Workspaces Tab --- */}
            {activeTab === 'workspaces' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-white">Attached Applications</h2>
                    <p className="text-slate-500">Manage multi-tenant isolation and tenant-specific settings</p>
                  </div>
                  <button className="bg-emerald-500 text-black px-4 py-2 rounded-xl font-bold hover:bg-emerald-400 transition-colors">
                    + Attach New App
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  {tenants.map((tenant) => (
                    <Card key={tenant.id} className={cn(
                      "bg-[#0D0D0E] border-white/5 transition-all",
                      activeTenant.id === tenant.id ? "border-emerald-500/50 bg-emerald-500/[0.02]" : ""
                    )}>
                      <CardContent className="p-6 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center">
                            <Box className={cn("w-6 h-6", activeTenant.id === tenant.id ? "text-emerald-500" : "text-slate-500")} />
                          </div>
                          <div>
                            <h3 className="text-lg font-bold text-white">{tenant.name}</h3>
                            <p className="text-sm text-slate-500 font-mono">{tenant.subdomain}.propos.io</p>
                            <p className="text-[10px] text-emerald-500/60 font-mono mt-1 uppercase tracking-tighter">Schema: {tenant.schemaName}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-8">
                          <div className="text-right">
                            <p className="text-xs text-slate-500 uppercase tracking-widest font-mono">Plan</p>
                            <Badge variant="outline" className="mt-1">{tenant.plan}</Badge>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-slate-500 uppercase tracking-widest font-mono">Region</p>
                            <p className="text-sm text-slate-300 font-mono">{tenant.region}</p>
                          </div>
                          <button 
                            onClick={() => setActiveTenant(tenant)}
                            className={cn(
                              "px-4 py-2 rounded-lg text-sm font-bold transition-all",
                              activeTenant.id === tenant.id 
                                ? "bg-emerald-500/20 text-emerald-500 cursor-default" 
                                : "bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white"
                            )}
                          >
                            {activeTenant.id === tenant.id ? "Active" : "Switch"}
                          </button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                <Card className="bg-emerald-500/5 border-emerald-500/20">
                  <CardContent className="p-6 flex items-start gap-4">
                    <ShieldCheck className="w-6 h-6 text-emerald-500 mt-1" />
                    <div>
                      <h4 className="font-bold text-emerald-500">Schema Isolation Policy</h4>
                      <p className="text-sm text-slate-400 mt-1">
                        PropOS uses <code className="text-emerald-200 bg-emerald-500/20 px-1 rounded">django-tenants</code> for physical data isolation. 
                        Each App resides in a dedicated PostgreSQL schema. The <code className="text-emerald-200 bg-emerald-500/20 px-1 rounded">public</code> schema is reserved for shared management data.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* --- AI Assistant Tab --- */}
            {activeTab === 'assistant' && (
              <Card className="bg-[#0D0D0E] border-white/5 h-[calc(100vh-200px)] flex flex-col">
                <CardHeader className="border-b border-white/5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center">
                      <MessageSquare className="w-6 h-6 text-emerald-500" />
                    </div>
                    <div>
                      <CardTitle className="text-white">PropOS AI Assistant</CardTitle>
                      <CardDescription>Ask about infrastructure, debugging, or optimization</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 overflow-hidden p-0 flex flex-col">
                  <ScrollArea className="flex-1 p-6" ref={scrollRef}>
                    <div className="space-y-6">
                      {messages.map((msg, i) => (
                        <div key={i} className={cn(
                          "flex gap-4 max-w-[85%]",
                          msg.role === 'user' ? "ml-auto flex-row-reverse" : ""
                        )}>
                          <div className={cn(
                            "w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center",
                            msg.role === 'ai' ? "bg-emerald-500/10 text-emerald-500" : "bg-white/10 text-white"
                          )}>
                            {msg.role === 'ai' ? <Layers className="w-4 h-4" /> : <Terminal className="w-4 h-4" />}
                          </div>
                          <div className={cn(
                            "p-4 rounded-2xl text-sm leading-relaxed",
                            msg.role === 'ai' ? "bg-white/[0.03] text-slate-300 border border-white/5" : "bg-emerald-600 text-white"
                          )}>
                            {msg.content.split('\n').map((line, j) => (
                              <p key={j} className={line.trim() === '' ? 'h-2' : 'mb-1'}>
                                {line}
                              </p>
                            ))}
                          </div>
                        </div>
                      ))}
                      {isTyping && (
                        <div className="flex gap-4">
                          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                            <Layers className="w-4 h-4" />
                          </div>
                          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 flex gap-1">
                            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" />
                            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce [animation-delay:0.2s]" />
                            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce [animation-delay:0.4s]" />
                          </div>
                        </div>
                      )}
                    </div>
                  </ScrollArea>
                  <div className="p-6 border-t border-white/5 bg-white/[0.01]">
                    <div className="relative">
                      <input 
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                        placeholder="Ask PropOS AI..."
                        className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 pr-12 text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500/50 transition-all"
                      />
                      <button 
                        onClick={handleSendMessage}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-emerald-500 hover:text-emerald-400 transition-colors"
                      >
                        <ArrowUpRight className="w-6 h-6" />
                      </button>
                    </div>
                    <p className="text-[10px] text-slate-600 mt-3 text-center uppercase tracking-widest font-mono">
                      Powered by Gemini 3 Flash • Production Context Enabled
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* --- Infrastructure Tab --- */}
            {activeTab === 'infrastructure' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[
                  { name: 'App Server', type: 'EC2 t3.medium', ip: '10.0.1.45', region: 'us-east-1a', status: 'healthy' },
                  { name: 'DB Master', type: 'RDS db.t3.large', ip: '10.0.2.12', region: 'us-east-1b', status: 'healthy' },
                  { name: 'Redis Node', type: 'ElastiCache', ip: '10.0.2.88', region: 'us-east-1c', status: 'healthy' },
                  { name: 'Static Assets', type: 'S3 Bucket', ip: 'CDN Edge', region: 'Global', status: 'healthy' },
                  { name: 'Log Aggregator', type: 'Loki/Promtail', ip: '10.0.3.5', region: 'us-east-1a', status: 'warning' },
                ].map((node, i) => (
                  <Card key={i} className="bg-[#0D0D0E] border-white/5 hover:border-white/10 transition-all group">
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between mb-6">
                        <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center group-hover:bg-emerald-500/10 transition-colors">
                          <Server className="w-6 h-6 text-slate-400 group-hover:text-emerald-400 transition-colors" />
                        </div>
                        <StatusBadge status={node.status as any} />
                      </div>
                      <div className="space-y-4">
                        <div>
                          <h4 className="text-lg font-bold text-white">{node.name}</h4>
                          <p className="text-xs text-slate-500 font-mono">{node.type}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-4 text-[10px] font-mono uppercase tracking-wider">
                          <div>
                            <p className="text-slate-600 mb-1">IP Address</p>
                            <p className="text-slate-300">{node.ip}</p>
                          </div>
                          <div>
                            <p className="text-slate-600 mb-1">Region</p>
                            <p className="text-slate-300">{node.region}</p>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* --- Mobile Nav (Simplified) --- */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-[#0D0D0E] border-t border-white/5 p-4 flex justify-around items-center z-50">
        <button onClick={() => setActiveTab('overview')} className={cn("p-2", activeTab === 'overview' ? "text-emerald-500" : "text-slate-500")}>
          <LayoutDashboard className="w-6 h-6" />
        </button>
        <button onClick={() => setActiveTab('monitoring')} className={cn("p-2", activeTab === 'monitoring' ? "text-emerald-500" : "text-slate-500")}>
          <Activity className="w-6 h-6" />
        </button>
        <button onClick={() => setActiveTab('cicd')} className={cn("p-2", activeTab === 'cicd' ? "text-emerald-500" : "text-slate-500")}>
          <RefreshCw className="w-6 h-6" />
        </button>
        <button onClick={() => setActiveTab('workspaces')} className={cn("p-2", activeTab === 'workspaces' ? "text-emerald-500" : "text-slate-500")}>
          <Box className="w-6 h-6" />
        </button>
        <button onClick={() => setActiveTab('assistant')} className={cn("p-2", activeTab === 'assistant' ? "text-emerald-500" : "text-slate-500")}>
          <MessageSquare className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
}
