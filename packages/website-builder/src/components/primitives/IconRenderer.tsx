import {
  Award,
  BookOpen,
  Building2,
  Bus,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Cpu,
  FlaskConical,
  Globe,
  GraduationCap,
  Heart,
  Home,
  Library,
  MapPin,
  Microscope,
  Music,
  Palette,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  Users,
} from "lucide-react";

const ICON_MAP = {
  award: Award,
  book: BookOpen,
  building: Building2,
  bus: Bus,
  calendar: Calendar,
  check: CheckCircle2,
  clock: Clock,
  compass: Compass,
  cpu: Cpu,
  flask: FlaskConical,
  globe: Globe,
  graduation: GraduationCap,
  heart: Heart,
  home: Home,
  library: Library,
  "map-pin": MapPin,
  microscope: Microscope,
  music: Music,
  palette: Palette,
  phone: Phone,
  shield: ShieldCheck,
  sparkles: Sparkles,
  star: Star,
  trophy: Trophy,
  users: Users,
} as const;

export function IconRenderer({
  name,
  size = 20,
}: {
  name?: string;
  size?: number;
}) {
  const key = (name ?? "sparkles").toLowerCase() as keyof typeof ICON_MAP;
  const Icon = ICON_MAP[key] ?? Sparkles;
  return <Icon size={size} aria-hidden="true" />;
}
