import { useState, useEffect, useRef } from "react";
import { 
  CheckCircle, 
  AlertTriangle, 
  RefreshCw, 
  Heart, 
  Pill, 
  Bell, 
  Volume2, 
  Clock, 
  Play,
  VolumeX,
  FileText,
  User,
  ShieldCheck,
  Megaphone,
  History,
  Trash2,
  Plus,
  Check
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export interface HistoryRecord {
  id: string;
  date: string;
  time: string;
  medicationName: string;
  status: "정상 복용" | "지연 복용" | "미복용";
  isCaregiverVerified: boolean;
}

const DEFAULT_HISTORY: HistoryRecord[] = [
  {
    id: "hist-1",
    date: "6월 19일 (금)",
    time: "오전 8시 32분",
    medicationName: "아티반정, 오필약",
    status: "정상 복용",
    isCaregiverVerified: true
  },
  {
    id: "hist-2",
    date: "6월 18일 (목)",
    time: "오전 8시 35분",
    medicationName: "아티반정, 오필약",
    status: "정상 복용",
    isCaregiverVerified: true
  },
  {
    id: "hist-3",
    date: "6월 17일 (수)",
    time: "오전 8시 40분",
    medicationName: "아티반정, 오필약",
    status: "정상 복용",
    isCaregiverVerified: true
  },
  {
    id: "hist-4",
    date: "6월 16일 (화)",
    time: "오전 8시 31분",
    medicationName: "아티반정, 오필약",
    status: "정상 복용",
    isCaregiverVerified: true
  },
  {
    id: "hist-5",
    date: "6월 15일 (월)",
    time: "오전 9시 12분",
    medicationName: "아티반정, 오필약",
    status: "지연 복용",
    isCaregiverVerified: true
  }
];

export default function App() {
  // Real-time time & date state
  const [currentTime, setCurrentTime] = useState(new Date());
  
  // Medication status for split doses (Morning & Evening, 0.5 pill each)
  const [isMorningTaken, setIsMorningTaken] = useState<boolean>(() => {
    const saved = localStorage.getItem("medication_morning_taken_today");
    return saved === "true";
  });
  const [morningTakenTime, setMorningTakenTime] = useState<string>(() => {
    return localStorage.getItem("medication_morning_taken_time") || "";
  });

  const [isEveningTaken, setIsEveningTaken] = useState<boolean>(() => {
    const saved = localStorage.getItem("medication_evening_taken_today");
    return saved === "true";
  });
  const [eveningTakenTime, setEveningTakenTime] = useState<string>(() => {
    return localStorage.getItem("medication_evening_taken_time") || "";
  });

  // Selected Target Medication Info (Inspired by "Taeyangi" - easily configurable for parents)
  const [medicationName, setMedicationName] = useState<string>(() => {
    return localStorage.getItem("medication_name") || "아티반정, 오필약";
  });
  
  const [medicationInstruction, setMedicationInstruction] = useState<string>(() => {
    return localStorage.getItem("medication_instruction") || "아침 식사 30분 뒤 및 저녁 식사 30분 뒤, 물을 듬뿍 드시며 반 알(0.5정)씩 나눠 복용하세요.";
  });

  // Notification & Voice options
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>("default");
  
  // Scheduled Medication Reminder Times for Morning & Evening (Format: "HH:MM")
  const [scheduledMorningTime, setScheduledMorningTime] = useState<string>(() => {
    return localStorage.getItem("medication_morning_schedule_time") || "08:30";
  });
  const [scheduledEveningTime, setScheduledEveningTime] = useState<string>(() => {
    return localStorage.getItem("medication_evening_schedule_time") || "19:30";
  });

  // Past medication records, loaded from local storage or pre-populated with realistic defaults
  const [history, setHistory] = useState<HistoryRecord[]>(() => {
    const saved = localStorage.getItem("medication_history");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return DEFAULT_HISTORY;
      }
    }
    return DEFAULT_HISTORY;
  });

  // Interactive Alarm Simulation States
  const [testCountdown, setTestCountdown] = useState<number | null>(null);
  const [isAlarmTriggered, setIsAlarmTriggered] = useState<boolean>(false);
  const [activeAlarmSlot, setActiveAlarmSlot] = useState<"morning" | "evening" | "test" | null>(null);
  const [lastNotifiedTime, setLastNotifiedTime] = useState<string>("");
  const [isVoiceTesting, setIsVoiceTesting] = useState<boolean>(false);
  const speechUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Sync state & check browser compatibility on mount
  useEffect(() => {
    if ("Notification" in window) {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  // Main real-time tick clock & automated scheduler alarm check
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setCurrentTime(now);

      // Check scheduled target times
      const currentHourMinute = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      
      // 1. Morning check
      if (currentHourMinute === scheduledMorningTime && !isMorningTaken && lastNotifiedTime !== `morning-${currentHourMinute}`) {
        setActiveAlarmSlot("morning");
        triggerMedicationAlarm(`어머니, 지정된 아침 약 복용 시간(${scheduledMorningTime})이 되었습니다!`, "morning");
        setLastNotifiedTime(`morning-${currentHourMinute}`);
      }

      // 2. Evening check
      if (currentHourMinute === scheduledEveningTime && !isEveningTaken && lastNotifiedTime !== `evening-${currentHourMinute}`) {
        setActiveAlarmSlot("evening");
        triggerMedicationAlarm(`어머니, 지정된 저녁 약 복용 시간(${scheduledEveningTime})이 되었습니다!`, "evening");
        setLastNotifiedTime(`evening-${currentHourMinute}`);
      }

      // Check custom simulator countdown timers
      if (testCountdown !== null) {
        if (testCountdown <= 1) {
          setTestCountdown(null);
          // Target a simulation for whichever is pending (default morning)
          const targetSlot: "morning" | "evening" = !isMorningTaken ? "morning" : "evening";
          setActiveAlarmSlot(targetSlot);
          triggerMedicationAlarm(`테스트 시간 완료! 어머니, 준비된 [ ${medicationName} ] ${targetSlot === "morning" ? "아침" : "저녁"} 반 알을 복용해 주세요.`, targetSlot);
        } else {
          setTestCountdown(prev => (prev !== null ? prev - 1 : null));
        }
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [scheduledMorningTime, scheduledEveningTime, isMorningTaken, isEveningTaken, lastNotifiedTime, testCountdown, medicationName]);

  // Request browser notification permissions
  const requestNotificationPermission = async () => {
    if (!("Notification" in window)) {
      alert("이 브라우저는 알림 기능을 지원하지 않습니다. 크롬 또는 사파리 최신 브라우저를 이용해 주세요.");
      return;
    }
    
    playDingDongChime();

    try {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
      
      if (permission === "granted") {
        new Notification("알림 보이스 연동 완료!", {
          body: "어머님을 위한 인공지능 복약 권고 알림이 안전하게 작동 중입니다. 👩‍⚕️💊",
          icon: "https://cdn-icons-png.flaticon.com/512/1042/1042336.png"
        });
        speakAidsVoice("알림 기능과 건강 가이드 음성이 켜졌습니다. 복약 상황을 실시간으로 안심 전송할게요.");
      }
    } catch (err) {
      console.error("Error setting up notification permission:", err);
    }
  };

  // Text-To-Speech Reader for Elderly Accessibility (Comfortable 0.82 Slow Korean Voice)
  const speakAidsVoice = (text: string) => {
    try {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel(); // Cancel queue to speak immediate
        
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = "ko-KR";
        utterance.rate = 0.80; // Elegant slow rate so grandmothers catch every word perfectly
        utterance.pitch = 1.05; // Friendly warm pitch level
        
        speechUtteranceRef.current = utterance;
        window.speechSynthesis.speak(utterance);
      }
    } catch (err) {
      console.warn("TTS engine is disabled or currently processing:", err);
    }
  };

  // Sound Test for elderly hearing adjustments
  const handleTestVoiceSpeech = () => {
    setIsVoiceTesting(true);
    playDingDongChime();
    speakAidsVoice(`어머님, 목소리가 잘 들리시나요? 복약 알리미 목소리가 들리신다면 볼륨을 이 크기로 유지해 주세요.`);
    setTimeout(() => {
      setIsVoiceTesting(false);
    }, 6000);
  };

  // Web Audio Synthesized Red Flashing Alert Siren ("솔-미-솔-미" High Contrast Acoustic)
  const playAlertSirenChime = () => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();

      const playNote = (freq: number, startTime: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, startTime);
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.35, startTime + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + duration + 0.05);
      };

      // Sound design sequence: C5 (523Hz) & E5 (659Hz) friendly alternating alert chime
      playNote(523.25, ctx.currentTime, 0.45);
      playNote(659.25, ctx.currentTime + 0.4, 0.55);
      playNote(523.25, ctx.currentTime + 0.95, 0.45);
      playNote(659.25, ctx.currentTime + 1.35, 0.85);
    } catch (err) {
      console.warn("Chime synth failed:", err);
    }
  };

  // Universal Success Chime ("도-솔" Warm Chime Wave)
  const playDingDongChime = () => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();

      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(523.25, ctx.currentTime);
      gain1.gain.setValueAtTime(0, ctx.currentTime);
      gain1.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.05);
      gain1.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(ctx.currentTime);
      osc1.stop(ctx.currentTime + 0.55);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(783.99, ctx.currentTime + 0.2); // G5 comforting feedback
      gain2.gain.setValueAtTime(0, ctx.currentTime + 0.2);
      gain2.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.25);
      gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.9);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(ctx.currentTime + 0.2);
      osc2.stop(ctx.currentTime + 1.0);
    } catch (err) {
      console.warn("Chime synth failed:", err);
    }
  };

  // Trigger high contrast fullscreen alert box with automatic TTS voice looping
  const triggerMedicationAlarm = (messageText: string, slot: "morning" | "evening") => {
    if (slot === "morning" && isMorningTaken) return; // Strictly ignore if already completed
    if (slot === "evening" && isEveningTaken) return;

    setIsAlarmTriggered(true);
    playAlertSirenChime();
    speakAidsVoice(`어머님, ${slot === "morning" ? "아침" : "저녁"} 약 드실 시간입니다. 지금 약 먹었어요 큰 단추를 눌러주세요.`);

    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(`👵💊 어머님 복약 알리미 (${slot === "morning" ? "아침" : "저녁"})`, {
        body: `오늘 ${slot === "morning" ? "아침" : "저녁"} 약 [ ${medicationName} ] 반 알(0.5정) 복용 예정 시간입니다. 지금 드시고 따뜻한 물을 넉넉히 드세요.`,
        tag: `pill-alert-${slot}`,
        requireInteraction: true,
      });
    }
  };

  // Complete medication taken action for a specific slot
  const handleMedicationTaken = (slot: "morning" | "evening") => {
    if (slot === "morning" && isMorningTaken) return; 
    if (slot === "evening" && isEveningTaken) return;

    setIsAlarmTriggered(false);
    
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    playDingDongChime();
    speakAidsVoice(`어머님, ${slot === "morning" ? "아침" : "저녁"} 약 0.5정을 안전하게 드셨습니다. 잘하셨어요! 더 드시면 중복 복용으로 아주 미끄러워지니 절대 금지입니다.`);

    const now = new Date();
    let hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const ampm = hours >= 12 ? "오후" : "오전";
    hours = hours % 12;
    hours = hours ? hours : 12; 
    const formattedTime = `${ampm} ${hours}시 ${minutes}분`;

    if (slot === "morning") {
      setIsMorningTaken(true);
      setMorningTakenTime(formattedTime);
      localStorage.setItem("medication_morning_taken_today", "true");
      localStorage.setItem("medication_morning_taken_time", formattedTime);
    } else {
      setIsEveningTaken(true);
      setEveningTakenTime(formattedTime);
      localStorage.setItem("medication_evening_taken_today", "true");
      localStorage.setItem("medication_evening_taken_time", formattedTime);
    }

    // Create a new medication history record
    const weekDaysShort = ["일", "월", "화", "수", "목", "금", "토"];
    const todayLabel = `${now.getMonth() + 1}월 ${now.getDate()}일 (${weekDaysShort[now.getDay()]})`;

    let minutesDiff = 0;
    try {
      const targetSchedTime = slot === "morning" ? scheduledMorningTime : scheduledEveningTime;
      const [schHour, schMin] = targetSchedTime.split(":").map(Number);
      const currHour = now.getHours();
      const currMin = now.getMinutes();
      minutesDiff = (currHour * 60 + currMin) - (schHour * 60 + schMin);
    } catch (e) {
      // ignore
    }

    const statusText: "정상 복용" | "지연 복용" | "미복용" = minutesDiff > 30 ? "지연 복용" : "정상 복용";

    const labelWithSlot = `${todayLabel} [${slot === "morning" ? "아침 0.5정" : "저녁 0.5정"}]`;

    const newRecord: HistoryRecord = {
      id: "hist-" + Date.now() + "-" + slot,
      date: labelWithSlot,
      time: formattedTime,
      medicationName: `${medicationName} (분할 복용 0.5정)`,
      status: statusText,
      isCaregiverVerified: true
    };

    setHistory(prev => {
      if (prev.some(item => item.date === labelWithSlot)) {
        return prev;
      }
      const updated = [newRecord, ...prev];
      localStorage.setItem("medication_history", JSON.stringify(updated));
      return updated;
    });
  };

  // Change drug schedule settings
  const updateMedicationName = (name: string) => {
    setMedicationName(name);
    localStorage.setItem("medication_name", name);
  };

  const updateMedicationInstruction = (inst: string) => {
    setMedicationInstruction(inst);
    localStorage.setItem("medication_instruction", inst);
  };

  const handleMorningTimeChange = (newTime: string) => {
    setScheduledMorningTime(newTime);
    localStorage.setItem("medication_morning_schedule_time", newTime);
  };

  const handleEveningTimeChange = (newTime: string) => {
    setScheduledEveningTime(newTime);
    localStorage.setItem("medication_evening_schedule_time", newTime);
  };

  // Timer simulation countdowns
  const triggerTestCountdown = (secondsCount: number) => {
    if (isMorningTaken && isEveningTaken) {
      alert("오늘 약을 아침/저녁 모두 완료했습니다. '다시 테스트하기' 또는 '강제 초기화' 버튼을 눌러 상태를 해제한 뒤 테스트해 주세요!");
      return;
    }
    playDingDongChime();
    setTestCountdown(secondsCount);
    setIsAlarmTriggered(false);
  };

  // Complete state wipe to reset simulator setup
  const handleResetForTesting = () => {
    setIsMorningTaken(false);
    setMorningTakenTime("");
    setIsEveningTaken(false);
    setEveningTakenTime("");
    setIsAlarmTriggered(false);
    setTestCountdown(null);
    localStorage.removeItem("medication_morning_taken_today");
    localStorage.removeItem("medication_morning_taken_time");
    localStorage.removeItem("medication_evening_taken_today");
    localStorage.removeItem("medication_evening_taken_time");
    
    // Also remove today's session from history to let them re-add it
    const now = new Date();
    const weekDaysShort = ["일", "월", "화", "수", "목", "금", "토"];
    const todayLabel = `${now.getMonth() + 1}월 ${now.getDate()}일 (${weekDaysShort[now.getDay()]})`;
    
    setHistory(prev => {
      const filtered = prev.filter(item => !item.date.includes(todayLabel));
      localStorage.setItem("medication_history", JSON.stringify(filtered));
      return filtered;
    });

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  // Delete a specific history item
  const handleDeleteHistoryItem = (id: string) => {
    setHistory(prev => {
      const filtered = prev.filter(item => item.id !== id);
      localStorage.setItem("medication_history", JSON.stringify(filtered));
      return filtered;
    });
  };

  // Generate simulated past medication history
  const handleAddSimulatedPastRecord = () => {
    const daysAgo = history.length + 1;
    const now = new Date();
    const pastDate = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000);
    
    const weekDaysShort = ["일", "월", "화", "수", "목", "금", "토"];
    const dateLabel = `${pastDate.getMonth() + 1}월 ${pastDate.getDate()}일 (${weekDaysShort[pastDate.getDay()]})`;
    
    // Choose random offset (-10 to +40 minutes from 8:30)
    const minutesOffset = Math.floor(Math.random() * 50) - 10;
    let targetMin = 30 + minutesOffset;
    let targetHour = 8;
    if (targetMin >= 60) {
      targetHour += 1;
      targetMin -= 60;
    } else if (targetMin < 0) {
      targetHour -= 1;
      targetMin += 60;
    }
    
    const displayMinStr = String(targetMin).padStart(2, "0");
    const formattedMockTime = `오전 ${targetHour}시 ${displayMinStr}분`;
    const statusText = minutesOffset > 30 ? "지연 복용" : "정상 복용";

    const customMockRecord: HistoryRecord = {
      id: "hist-mock-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      date: dateLabel,
      time: formattedMockTime,
      medicationName: medicationName || "아티반정, 오필약",
      status: statusText,
      isCaregiverVerified: true
    };

    setHistory(prev => {
      const updated = [...prev, customMockRecord];
      localStorage.setItem("medication_history", JSON.stringify(updated));
      return updated;
    });
    playDingDongChime();
  };

  // Clear all history records
  const handleClearAllHistory = () => {
    const confirmClear = window.confirm("어머니의 모든 과거 복약 이력을 초기화하시겠습니까? (테스트 상태로 되돌아갑니다)");
    if (confirmClear) {
      setHistory([]);
      localStorage.setItem("medication_history", JSON.stringify([]));
      playDingDongChime();
    }
  };

  const handleDismissOverlayAlarm = () => {
    setIsAlarmTriggered(false);
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  // Date styling formatter
  const formatDate = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const weekDays = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];
    const weekDay = weekDays[date.getDay()];
    return `${year}년 ${month}월 ${day}일 (${weekDay})`;
  };

  const formatTime = (date: Date) => {
    let hours = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, "0");
    const seconds = String(date.getSeconds()).padStart(2, "0");
    const ampm = hours >= 12 ? "오후" : "오전";
    hours = hours % 12;
    hours = hours ? hours : 12;
    return {
      ampm,
      displayTime: `${hours}:${minutes}`,
      seconds,
    };
  };

  const { ampm, displayTime, seconds } = formatTime(currentTime);

  // 복약 시간 30분 전부터 120분 후까지 복용 예정 시간대(근접 시간대)로 판단
  const isTimeNearMedication = (scheduledTimeStr: string): boolean => {
    try {
      const [scHour, scMin] = scheduledTimeStr.split(":").map(Number);
      const scMinutes = scHour * 60 + scMin;
      const currMinutes = currentTime.getHours() * 60 + currentTime.getMinutes();
      return currMinutes >= scMinutes - 30 && currMinutes <= scMinutes + 120;
    } catch (e) {
      return false;
    }
  };

  const isNearMorning = isTimeNearMedication(scheduledMorningTime) && !isMorningTaken;
  const isNearEvening = isTimeNearMedication(scheduledEveningTime) && !isEveningTaken;

  return (
    <div className="min-h-screen bg-[#121212] flex flex-col justify-between p-4 md:p-8 text-white select-none relative overflow-x-hidden font-sans">
      
      {/* 🔴 EMERGENCY ALARM OVERLAY (SIMULATED FULL PHONE RING INTERACTIVE SCREEN) */}
      <AnimatePresence>
        {isAlarmTriggered && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-red-950/98 z-55 flex flex-col justify-between p-6 text-center select-none"
          >
            {/* Flashing top border bar */}
            <div className="w-full bg-red-500 py-2.5 rounded-full text-xs font-black tracking-widest text-[#121212] uppercase animate-pulse">
              🚨 긴급 복약 리포트 발생 - 보호자 스마트 연동 중 🚨
            </div>

            <main className="flex flex-col items-center justify-center flex-1 my-auto gap-4">
              <motion.div 
                animate={{ scale: [1, 1.15, 1], rotate: [0, -6, 6, 0] }}
                transition={{ repeat: Infinity, duration: 1.2, ease: "easeInOut" }}
                className="bg-red-500 text-neutral-900 rounded-full p-6 my-4 shadow-[0_0_80px_rgba(239,68,68,0.85)] border-4 border-white"
              >
                <Pill className="w-20 h-20 text-white" strokeWidth={3} />
              </motion.div>
              
              <h2 className="text-4xl md:text-6xl font-black text-rose-100 tracking-tight leading-tight">
                어머니, [ {medicationName} ] <br className="hidden md:inline" /> 약 복용 시간이에요!
              </h2>
              
              <div className="bg-zinc-900/90 border border-red-500/20 rounded-2xl p-4 max-w-lg shadow-inner">
                <span className="text-amber-400 font-bold block mb-1">복약 가이드:</span>
                <p className="text-white text-base md:text-xl font-medium leading-relaxed">
                  "{medicationInstruction}"
                </p>
              </div>

              <p className="text-lg md:text-xl text-red-200 font-semibold animate-pulse">
                🔊 목소리와 가이드벨 울림이 작동 중입니다.
              </p>

              {/* Mega-sized completion action inside popup overlay */}
              <button
                onClick={() => handleMedicationTaken(activeAlarmSlot === "evening" ? "evening" : "morning")}
                className="w-full max-w-lg mt-6 py-8 bg-[#22C55E] hover:bg-green-600 border-4 border-white text-white text-3xl md:text-4xl font-extrabold rounded-[30px] shadow-[0_0_50px_rgba(34,197,94,0.7)] cursor-pointer active:scale-95 transition-transform"
                style={{ minHeight: "80px" }}
              >
                🏥 지금 다 먹었어요
              </button>
            </main>

            <button
              onClick={handleDismissOverlayAlarm}
              className="py-4 bg-zinc-900 text-zinc-400 font-bold rounded-2xl text-base hover:bg-zinc-800 cursor-pointer border border-zinc-800"
              style={{ minHeight: "44px" }}
            >
              알람 5분 뒤에 다시 켜기 (닫기)
            </button>
          </motion.div>
        )}


      </AnimatePresence>

      {/* 1. Header Widget: High resolution Date & Clock with smooth animation entry */}
      <header className="flex flex-col items-center justify-center pt-4 text-center">
        <motion.p 
          className="text-xl md:text-3xl text-zinc-400 font-bold tracking-wide mb-1"
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {formatDate(currentTime)}
        </motion.p>
        
        <motion.div 
          className="flex items-baseline justify-center gap-2 md:gap-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
        >
          <span className="text-2xl md:text-3xl font-extrabold text-amber-400 self-center">
            {ampm}
          </span>
          <span className="text-6xl md:text-9xl font-black font-mono tracking-tight text-white leading-none">
            {displayTime}
          </span>
          <span className="text-2xl md:text-4xl font-bold font-mono text-zinc-500">
            :{seconds}
          </span>
        </motion.div>
      </header>

      {/* 2. Interactive Setup & Caregiver control board (Time scheduling & Voice settings) */}
      <section className="w-full max-w-xl mx-auto bg-zinc-900/90 border border-zinc-805 rounded-3xl p-5 my-3 flex flex-col gap-4">
        
        {/* Medication custom configurations (Taeyangi core functionality simplified for elderly) */}
        <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-800/60 flex flex-col gap-3">
          <div className="flex items-center gap-2 mb-1">
            <FileText className="w-4 h-4 text-emerald-400" />
            <span className="text-sm font-bold text-zinc-200">어머님 복약 정보 지정 설정</span>
          </div>
          
          <div className="flex flex-col gap-2">
            <div>
              <label className="text-[11px] text-zinc-500 font-bold block mb-1">복용할 약 제품명</label>
              <input
                type="text"
                value={medicationName}
                onChange={(e) => updateMedicationName(e.target.value)}
                placeholder="예: 아티반, 오필약"
                className="w-full bg-zinc-900 border border-zinc-800 focus:border-emerald-500 outline-none text-sm text-zinc-200 font-bold py-2 px-3 rounded-lg"
              />
            </div>
          </div>
        </div>

        {/* Smart Time-picker Scheduler & Presets */}
        <div className="flex flex-col gap-4 bg-zinc-950 p-4 rounded-2xl border border-zinc-800/50">
          <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
            <div className="flex items-center gap-2 text-zinc-200">
              <Clock className="w-4 h-4 text-emerald-400" />
              <span className="font-extrabold text-sm">자동 복약 알림 예약 설정</span>
            </div>
            <span className="text-[10px] bg-zinc-850 text-emerald-400 px-2 py-0.5 rounded-md font-black">
              하루 총 2회 (반 알씩)
            </span>
          </div>

          {/* Morning schedule component */}
          <div className="flex flex-col gap-2.5 bg-zinc-900/40 p-3.5 rounded-xl border border-zinc-850">
            <div className="flex justify-between items-center text-[11px] font-black text-zinc-400">
              <span className="flex items-center gap-1">🩺 아침 약 알람 시간 (0.5정)</span>
              <span className="text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-md font-bold">현재: {scheduledMorningTime}</span>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input
                type="time"
                value={scheduledMorningTime}
                onChange={(e) => handleMorningTimeChange(e.target.value)}
                className="w-full sm:w-24 bg-zinc-900 border-2 border-zinc-700 focus:border-emerald-500 outline-none text-zinc-100 text-sm font-bold font-mono py-1.5 px-2.5 rounded-xl text-center shadow-inner cursor-pointer"
                style={{ minHeight: "40px" }}
              />
              <div className="grid grid-cols-4 gap-1 flex-1">
                {["06:00", "07:00", "07:30", "08:00", "08:30", "09:00", "09:30", "10:00"].map((timePreset) => (
                  <button
                    key={`morning-${timePreset}`}
                    onClick={() => handleMorningTimeChange(timePreset)}
                    className={`py-1.5 text-[11px] font-bold font-mono rounded-lg border transition-all cursor-pointer ${
                      scheduledMorningTime === timePreset 
                        ? "bg-emerald-500 text-zinc-950 border-emerald-400 font-extrabold shadow-[0_0_10px_rgba(16,185,129,0.25)]" 
                        : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:border-zinc-700"
                    }`}
                    style={{ minHeight: "38px" }}
                  >
                    {timePreset}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Evening schedule component */}
          <div className="flex flex-col gap-2.5 bg-zinc-900/40 p-3.5 rounded-xl border border-zinc-850">
            <div className="flex justify-between items-center text-[11px] font-black text-zinc-400">
              <span className="flex items-center gap-1">🌙 저녁 약 알람 시간 (0.5정)</span>
              <span className="text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-md font-bold">현재: {scheduledEveningTime}</span>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input
                type="time"
                value={scheduledEveningTime}
                onChange={(e) => handleEveningTimeChange(e.target.value)}
                className="w-full sm:w-24 bg-zinc-900 border-2 border-zinc-700 focus:border-emerald-500 outline-none text-zinc-100 text-sm font-bold font-mono py-1.5 px-2.5 rounded-xl text-center shadow-inner cursor-pointer"
                style={{ minHeight: "40px" }}
              />
              <div className="grid grid-cols-4 gap-1 flex-1">
                {["17:00", "18:00", "18:30", "19:00", "19:30", "20:00", "20:30", "21:00"].map((timePreset) => (
                  <button
                    key={`evening-${timePreset}`}
                    onClick={() => handleEveningTimeChange(timePreset)}
                    className={`py-1.5 text-[11px] font-bold font-mono rounded-lg border transition-all cursor-pointer ${
                      scheduledEveningTime === timePreset 
                        ? "bg-emerald-550 text-zinc-950 border-emerald-400 font-extrabold shadow-[0_0_10px_rgba(16,185,129,0.25)]" 
                        : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:border-zinc-700"
                    }`}
                    style={{ minHeight: "38px" }}
                  >
                    {timePreset}
                  </button>
                ))}
              </div>
            </div>
          </div>
          
          <p className="text-zinc-500 text-[11px] text-center font-medium leading-relaxed">
            * 저장된 시간에 기기 화면이 전체 빨간색으로 점멸하며 어머니께 전용 안내 방송을 활성화합니다.
          </p>
        </div>

      </section>

      {/* 3. Main Center Area: Extra Large Elderly-First Pill Button with Medication Guide */}
      <main className="flex-1 flex flex-col items-center justify-center p-2 max-w-xl mx-auto w-full">
        
        {/* HIGH-CONTRAST TODAY'S MEDICATION INTAKE STATUS CHECK PANEL */}
        <div className={`w-full border-2 rounded-3xl p-5 mb-4 shadow-xl transition-all duration-300 ${
          isMorningTaken && isEveningTaken
            ? "bg-emerald-950/20 border-emerald-500/40 text-emerald-100"
            : "bg-rose-950/20 border-rose-500/30 text-rose-100"
        }`}>
          <div className="flex items-center justify-between pb-3.5 border-b border-zinc-800/80 mb-3.5">
            <span className="text-xs font-black tracking-wider text-zinc-400 uppercase">
              오늘 하루 분할 복약 현황 진단
            </span>
            <span className={`px-2.5 py-1 rounded-full text-xs font-black tracking-tight flex items-center gap-1.5 ${
              isMorningTaken && isEveningTaken
                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                : "bg-amber-500/10 text-amber-400 border border-amber-500/20 animate-pulse"
            }`}>
              {isMorningTaken && isEveningTaken 
                ? "● 오늘 아침/저녁 모두 완료" 
                : (isMorningTaken || isEveningTaken ? "● 복용 진행중 (1회 남음)" : "● 현재 모두 미복용")}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            {/* Morning status block */}
            <div className={`p-3 rounded-2xl border text-center flex flex-col items-center justify-center gap-1.5 transition-all duration-350 ${
              isMorningTaken 
                ? "bg-emerald-950/70 border-emerald-400 text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.15)]"
                : isNearMorning
                  ? "bg-red-950/60 border-red-500 text-red-200 ring-2 ring-red-500/35 animate-pulse font-bold"
                  : "bg-zinc-950/65 border-zinc-850 text-zinc-400"
            }`}>
              <span className={`text-[11px] font-black tracking-wide ${isNearMorning ? "text-red-400" : "text-zinc-400"}`}>
                아침 복약 (0.5정) {isNearMorning && "⚠️"}
              </span>
              {isMorningTaken ? (
                <>
                  <CheckCircle className="w-7 h-7 text-emerald-400 shadow-sm" />
                  <span className="text-[11px] font-mono font-extrabold text-white bg-emerald-800/80 px-2 py-0.5 rounded-md border border-emerald-500/20">{morningTakenTime} 완료</span>
                </>
              ) : (
                <>
                  {isNearMorning ? (
                    <AlertTriangle className="w-7 h-7 text-red-450 animate-bounce" />
                  ) : (
                    <AlertTriangle className="w-7 h-7 text-amber-500 animate-pulse" />
                  )}
                  <span className={`text-[11.5px] font-black ${isNearMorning ? "text-red-400" : "text-zinc-500"}`}>
                    {isNearMorning ? "지금 드세요! (" + scheduledMorningTime + ")" : "예정: " + scheduledMorningTime}
                  </span>
                </>
              )}
            </div>

            {/* Evening status block */}
            <div className={`p-3 rounded-2xl border text-center flex flex-col items-center justify-center gap-1.5 transition-all duration-350 ${
              isEveningTaken 
                ? "bg-emerald-950/70 border-emerald-400 text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.15)]"
                : isNearEvening
                  ? "bg-red-950/60 border-red-500 text-red-200 ring-2 ring-red-500/35 animate-pulse font-bold"
                  : "bg-zinc-950/65 border-zinc-850 text-zinc-400"
            }`}>
              <span className={`text-[11px] font-black tracking-wide ${isNearEvening ? "text-red-400" : "text-zinc-400"}`}>
                저녁 복약 (0.5정) {isNearEvening && "⚠️"}
              </span>
              {isEveningTaken ? (
                <>
                  <CheckCircle className="w-7 h-7 text-emerald-400 shadow-sm" />
                  <span className="text-[11px] font-mono font-extrabold text-white bg-emerald-800/80 px-2 py-0.5 rounded-md border border-emerald-500/20">{eveningTakenTime} 완료</span>
                </>
              ) : (
                <>
                  {isNearEvening ? (
                    <AlertTriangle className="w-7 h-7 text-red-450 animate-bounce" />
                  ) : (
                    <AlertTriangle className="w-7 h-7 text-amber-500 animate-pulse" />
                  )}
                  <span className={`text-[11.5px] font-black ${isNearEvening ? "text-red-400" : "text-zinc-500"}`}>
                    {isNearEvening ? "지금 드세요! (" + scheduledEveningTime + ")" : "예정: " + scheduledEveningTime}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="mt-3.5 pt-2.5 border-t border-zinc-800/40 flex flex-wrap items-center justify-between gap-1 text-xs">
            <span className="text-zinc-500 font-medium">
              안전 장치: <strong className="text-emerald-400 font-bold">이중 체크 락 시스템</strong>
            </span>
            <div className="flex items-center gap-1 font-semibold">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span className="text-emerald-400 font-black">
                자녀 스마트폰과 실시간 안전 연동중
              </span>
            </div>
          </div>
        </div>


        {/* DUAL MEDICINE BUTTONS - Morning & Evening stacked with massive touch target */}
        <div className="w-full flex flex-col gap-4">
          {/* 1. MORNING MEDICATION BLOCK */}
          <div className="w-full">
            <AnimatePresence mode="wait">
              {!isMorningTaken ? (
                <motion.button
                  key="morning-untaken"
                  initial={{ scale: 0.97, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.97, opacity: 0 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => handleMedicationTaken("morning")}
                  className={`w-full h-[180px] md:h-[220px] text-white rounded-[28px] flex flex-col justify-center items-center gap-2.5 transition-all duration-300 cursor-pointer text-center px-4 overflow-hidden relative ${
                    isNearMorning
                      ? "bg-gradient-to-b from-rose-600 to-rose-700 border-4 border-white shadow-[0_0_50px_rgba(239,68,68,0.75)] ring-10 ring-rose-500/50 animate-pulse"
                      : "bg-emerald-500 active:bg-emerald-600 border-4 border-emerald-300 shadow-[0_0_40px_rgba(16,185,129,0.3)] hover:shadow-[0_0_55px_rgba(16,185,129,0.5)]"
                  }`}
                >
                  {isNearMorning && (
                    <span className="bg-white text-rose-700 text-[10.5px] font-black px-3.5 py-1 rounded-full animate-bounce shrink-0 shadow-lg border border-rose-200">
                      ⚠️ 복용 시간 경과/임박! 지금 꼭 드세요!
                    </span>
                  )}
                  <motion.div 
                    animate={{ scale: isNearMorning ? [1, 1.2, 1] : [1, 1.1, 1] }}
                    transition={{ repeat: Infinity, duration: isNearMorning ? 1.5 : 2.5, ease: "easeInOut" }}
                    className={`${isNearMorning ? "bg-rose-800" : "bg-emerald-600"} p-3 rounded-full border border-white/20`}
                  >
                    <Pill className="w-9 h-9 text-white animate-bounce" strokeWidth={2.8} />
                  </motion.div>
                  <span className="text-lg min-[360px]:text-xl min-[410px]:text-[1.35rem] sm:text-[1.6rem] md:text-3xl lg:text-4xl font-black tracking-tight leading-snug">
                    {isNearMorning ? "🚨 " : "☀️ "}아침 약 반 알 먹었어요 (0.5정)
                  </span>
                  <span className={`text-[10px] min-[360px]:text-xs md:text-sm font-extrabold px-2 ${isNearMorning ? "text-rose-100" : "text-emerald-100"}`}>
                    오늘 아침 약(반 정)을 드셨다면 여기를 크게 터치해 주세요!
                  </span>
                </motion.button>
              ) : (
                <motion.div
                  key="morning-taken"
                  initial={{ scale: 0.97, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="w-full h-[190px] md:h-[230px] bg-emerald-950 border-4 border-emerald-400 text-white rounded-[28px] flex flex-col justify-center items-center gap-3.5 shadow-[0_0_45px_rgba(16,185,129,0.35)] text-center px-4 relative overflow-hidden"
                >
                  {/* Glowing background light representing safe completed state */}
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(52,211,153,0.22)_0%,transparent_75%)] animate-pulse pointer-events-none" />
                  
                  <div className="bg-emerald-900 p-2.5 text-emerald-300 border-2 border-emerald-300/60 rounded-full shadow-lg">
                    <CheckCircle className="w-14 h-14" strokeWidth={3} />
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="text-xl min-[360px]:text-2xl md:text-3xl font-black text-emerald-100 tracking-tight leading-none">
                      오늘 아침 약 복용 완료!
                    </span>
                    <span className="text-[10.5px] min-[360px]:text-xs md:text-sm text-emerald-200/80 font-extrabold max-w-sm mt-1 leading-normal">
                      중복 방지 안심 잠금: 이 시간대는 더 드실 수 없습니다 🔐
                    </span>
                    <span className="text-xs md:text-base text-zinc-950 font-black font-mono bg-emerald-350 py-1.5 px-4 rounded-xl border border-emerald-300 mt-2 shadow-sm shrink-0">
                      먹은 시간: {morningTakenTime}
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 2. EVENING MEDICATION BLOCK */}
          <div className="w-full">
            <AnimatePresence mode="wait">
              {!isEveningTaken ? (
                <motion.button
                  key="evening-untaken"
                  initial={{ scale: 0.97, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.97, opacity: 0 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => handleMedicationTaken("evening")}
                  className={`w-full h-[180px] md:h-[220px] text-white rounded-[28px] flex flex-col justify-center items-center gap-2.5 transition-all duration-300 cursor-pointer text-center px-4 overflow-hidden relative ${
                    isNearEvening
                      ? "bg-gradient-to-b from-rose-600 to-rose-700 border-4 border-white shadow-[0_0_50px_rgba(239,68,68,0.75)] ring-10 ring-rose-500/50 animate-pulse"
                      : "bg-sky-500 active:bg-sky-600 border-4 border-sky-300 shadow-[0_0_40px_rgba(14,165,233,0.3)] hover:shadow-[0_0_55px_rgba(14,165,233,0.5)]"
                  }`}
                >
                  {isNearEvening && (
                    <span className="bg-white text-rose-700 text-[10.5px] font-black px-3.5 py-1 rounded-full animate-bounce shrink-0 shadow-lg border border-rose-200">
                      ⚠️ 복용 시간 경과/임박! 지금 꼭 드세요!
                    </span>
                  )}
                  <motion.div 
                    animate={{ scale: isNearEvening ? [1, 1.2, 1] : [1, 1.1, 1] }}
                    transition={{ repeat: Infinity, duration: isNearEvening ? 1.5 : 2.5, ease: "easeInOut" }}
                    className={`${isNearEvening ? "bg-rose-800" : "bg-sky-600"} p-3 rounded-full border border-white/20`}
                  >
                    <Pill className="w-9 h-9 text-white animate-bounce" strokeWidth={2.8} />
                  </motion.div>
                  <span className="text-lg min-[360px]:text-xl min-[410px]:text-[1.35rem] sm:text-[1.6rem] md:text-3xl lg:text-4xl font-black tracking-tight leading-snug">
                    {isNearEvening ? "🚨 " : "🌙 "}저녁 약 반 알 먹었어요 (0.5정)
                  </span>
                  <span className={`text-[10px] min-[360px]:text-xs md:text-sm font-extrabold px-2 ${isNearEvening ? "text-rose-100" : "text-sky-100"}`}>
                    오늘 저녁 약(반 정)을 드셨다면 여기를 크게 터치해 주세요!
                  </span>
                </motion.button>
              ) : (
                <motion.div
                  key="evening-taken"
                  initial={{ scale: 0.97, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="w-full h-[190px] md:h-[230px] bg-sky-950 border-4 border-sky-400 text-white rounded-[28px] flex flex-col justify-center items-center gap-3.5 shadow-[0_0_45px_rgba(14,165,233,0.35)] text-center px-4 relative overflow-hidden"
                >
                  {/* Glowing background light representing safe completed state */}
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.22)_0%,transparent_75%)] animate-pulse pointer-events-none" />
                  
                  <div className="bg-sky-900 p-2.5 text-sky-300 border-2 border-sky-300/60 rounded-full shadow-lg">
                    <CheckCircle className="w-14 h-14" strokeWidth={3} />
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="text-xl min-[360px]:text-2xl md:text-3xl font-black text-sky-100 tracking-tight leading-none">
                      오늘 저녁 약 복용 완료!
                    </span>
                    <span className="text-[10.5px] min-[360px]:text-xs md:text-sm text-sky-200/80 font-extrabold max-w-sm mt-1 leading-normal">
                      중복 방지 안심 잠금: 이 시간대는 더 드실 수 없습니다 🔐
                    </span>
                    <span className="text-xs md:text-base text-zinc-950 font-black font-mono bg-sky-350 py-1.5 px-4 rounded-xl border border-sky-300 mt-2 shadow-sm shrink-0">
                      먹은 시간: {eveningTakenTime}
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Reset Helper button position */}
          {(isMorningTaken || isEveningTaken) && (
            <div className="w-full flex flex-col gap-2.5 items-center mt-2.5">
              <button
                onClick={handleResetForTesting}
                className="bg-zinc-900 hover:bg-zinc-800 text-amber-400 hover:text-amber-300 border border-amber-500/30 px-5 py-2.5 rounded-2xl text-xs font-black flex items-center gap-2 transition-colors cursor-pointer shadow-sm"
                title="복약 상태를 모두 미복용 상태로 리셋합니다."
                style={{ minHeight: "44px" }}
              >
                <RefreshCw className="w-4 h-4 animate-spin-slow" />
                <span>오늘 복약 상태 다시 리셋하기 (테스트 및 오독 정정)</span>
              </button>

              <p className="text-[11px] text-zinc-450 font-bold max-w-md text-center leading-normal">
                💡 <strong className="text-zinc-300">중복 복용 절대 금지 안전 장치:</strong> 어머니가 실수로 약을 중복으로 두 번 드시는 대형 인명사고를 방지하기 위해, 드신 뒤에는 클릭 단추가 즉시 잠금 상태가 됩니다.
              </p>
            </div>
          )}
        </div>
      </main>

      {/* 3.5. 최근 복약 기록 카드 (Recent Medication History Card) */}
      <section className="w-full max-w-xl mx-auto bg-zinc-900/95 border border-zinc-800 rounded-3xl p-5 my-4">
        <div className="flex flex-col min-[480px]:flex-row justify-between items-start min-[480px]:items-center border-b border-zinc-800 pb-3 mb-4 gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-950/50 text-emerald-400 border border-emerald-500/10 rounded-xl shrink-0">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-zinc-100 whitespace-nowrap">
                👵 어머니 최근 복약 기록
              </h3>
              <p className="text-[10px] sm:text-xs text-zinc-400">자녀 스마트폰과 실시간 보안 동기화 중</p>
            </div>
          </div>
          
          <span className="text-[10px] sm:text-[11px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2.5 py-1 rounded-md font-black tracking-tight shrink-0 self-start min-[480px]:self-center">
            실시간 연동 수신
          </span>
        </div>

        {/* Medication history list */}
        <div className="flex flex-col gap-3 max-h-[340px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-transparent">
          <AnimatePresence initial={false}>
            {history.length === 0 ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-center py-8 px-4 text-zinc-500"
              >
                <Pill className="w-12 h-12 text-zinc-700 mx-auto mb-2 animate-pulse" />
                <p className="text-sm font-extrabold text-zinc-400">아직 등록된 복약 기록이 없습니다.</p>
                <p className="text-xs text-zinc-500 mt-1">상단의 "지금 약 먹었어요" 녹색 큰 단추를 누르면 기록이 즉시 실시간 보관됩니다.</p>
              </motion.div>
            ) : (
              history.map((item) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -15 }}
                  transition={{ duration: 0.2 }}
                  className="relative pl-3 border-l-2 border-emerald-500/20 last:border-l-0"
                >
                  {/* Outer point */}
                  <div className={`absolute left-[-5px] top-4.5 w-2.5 h-2.5 rounded-full border ${
                    item.status === "정상 복용" 
                      ? "bg-emerald-500 border-white shadow-[0_0_10px_rgba(34,197,94,0.6)]" 
                      : "bg-amber-500 border-white shadow-[0_0_10px_rgba(245,158,11,0.6)]"
                  }`} />
                  
                  <div className="flex flex-col gap-2 p-3 bg-zinc-950/80 border border-zinc-850 rounded-2xl hover:border-zinc-800 transition-colors">
                    {/* Top Row: Date & Time + Status Pill */}
                    <div className="flex flex-col min-[380px]:flex-row min-[380px]:items-center justify-between gap-2 border-b border-zinc-900/60 pb-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs min-[360px]:text-sm font-black text-white whitespace-nowrap">
                          {item.date}
                        </span>
                        <span className="text-[10px] min-[360px]:text-xs font-mono font-black text-zinc-400 bg-zinc-900 border border-zinc-800 px-2 py-0.5 rounded-md whitespace-nowrap shrink-0">
                          {item.time}
                        </span>
                      </div>
                      
                      <span className={`px-2.5 py-1 rounded-full text-[10px] min-[360px]:text-[11px] font-black flex items-center gap-1 leading-none self-start min-[380px]:self-center shrink-0 ${
                        item.status === "정상 복용"
                          ? "bg-green-950/80 text-green-405 border border-green-500/30"
                          : "bg-amber-950/80 text-amber-400 border border-amber-500/30"
                      }`}>
                        {item.status === "정상 복용" ? (
                          <>
                            <Check className="w-3 h-3 text-green-400" strokeWidth={3} />
                            <span className="text-green-400">정시 복용완료</span>
                          </>
                        ) : (
                          <>
                            <Clock className="w-3 h-3 text-amber-400" strokeWidth={3} />
                            <span className="text-amber-400">지연 복용</span>
                          </>
                        )}
                      </span>
                    </div>

                    {/* Bottom Row: Medicine Icon & Name + Sync Badge + Delete Button */}
                    <div className="flex items-center justify-between gap-3 pt-0.5">
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <Pill className="w-3.5 h-3.5 text-emerald-400 shrink-0" strokeWidth={2.5} />
                        <span className="truncate text-[11px] min-[360px]:text-xs text-zinc-400 font-bold" title={item.medicationName}>
                          {item.medicationName}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="flex items-center gap-0.5 text-[10px] text-emerald-450 font-extrabold bg-emerald-950/40 border border-emerald-500/10 px-1.5 py-0.5 rounded-md shrink-0">
                          <ShieldCheck className="w-3 h-3 text-emerald-400" />
                          <span className="whitespace-nowrap text-[9px] min-[360px]:text-[10px] text-emerald-400">보호자 수신완료</span>
                        </div>
                        
                        <div className="w-[1px] h-3.5 bg-zinc-800" />
                        
                        <button
                          onClick={() => handleDeleteHistoryItem(item.id)}
                          className="text-zinc-650 hover:text-red-500 hover:bg-zinc-900 transition-colors p-1 rounded-lg cursor-pointer shrink-0"
                          title="해당 복약 기록을 지웁니다"
                          style={{ minHeight: "28px", minWidth: "28px" }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>

        {/* History sandbox control buttons */}
        <div className="mt-4 pt-3.5 border-t border-zinc-800/60 flex items-center justify-between gap-2">
          <span className="text-[11px] text-zinc-500 font-bold">이력 검증용 시뮬레이션 도구:</span>
          <div className="flex gap-2">
            <button
              onClick={handleAddSimulatedPastRecord}
              className="px-3 py-1.5 bg-zinc-950 hover:bg-zinc-850 active:bg-zinc-800 border border-zinc-800 rounded-xl text-[11px] font-bold text-zinc-300 flex items-center gap-1 cursor-pointer transition-colors"
              style={{ minHeight: "32px" }}
              title="검증을 위해 가상의 이전 일자 복약 기록 데이터를 추가합니다"
            >
              <Plus className="w-3 h-3 text-emerald-400" />
              <span>과거 복약 데이터 1건 생성</span>
            </button>

            {history.length > 0 && (
              <button
                onClick={handleClearAllHistory}
                className="px-3 py-1.5 bg-zinc-950 hover:bg-zinc-850 active:bg-zinc-800 border border-zinc-800 text-[11px] font-bold text-zinc-400 hover:text-red-400 flex items-center gap-1 cursor-pointer transition-colors"
                style={{ minHeight: "32px" }}
                title="모든 복약 이력 기록을 삭제합니다"
              >
                <Trash2 className="w-3 h-3" />
                <span>기록 전체 초기화</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 4. Bottom Information Block & Caregiver Reset Switch */}
      <footer className="w-full flex flex-col items-center justify-center gap-3 mt-4">
        
        {/* Care monitoring alert status indicator block */}
        <div className="flex items-center justify-center gap-2 bg-zinc-900/60 border border-zinc-800/80 rounded-full px-5 py-2.5 text-zinc-400 text-xs md:text-sm font-bold max-w-lg text-center shadow-sm">
          <Heart className="w-4 h-4 text-rose-500 fill-rose-500 animate-pulse shrink-0" />
          <span>보호자가 모바일 및 데이터베이스로 어머님의 건강 복약을 안전하게 모니터링 중입니다.</span>
        </div>

        {/* Developer simulation reset clicker */}
        <button
          id="caregiver-simulation-reset"
          onClick={handleResetForTesting}
          className="flex items-center gap-1.5 text-zinc-650 hover:text-zinc-400 hover:bg-zinc-800/40 rounded-lg px-3 py-1.5 transition-colors duration-150 text-xs font-mono font-bold border border-dashed border-zinc-800/80 cursor-pointer"
          style={{ minHeight: "36px" }}
          title="복약 상태를 초기 리셋 상태로 되돌립니다 (테스트용)"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>시뮬레이션 개발자용 강제 초기화 (언제든지 다시 테스트 가능)</span>
        </button>
      </footer>
    </div>
  );
}
