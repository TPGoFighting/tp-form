import React from 'react';
import {
  AlignJustify,
  AlignLeft,
  Calendar,
  CheckSquare,
  ChevronDownSquare,
  CircleDot,
  Clock,
  CreditCard,
  EyeOff,
  Gauge,
  Hash,
  Heading,
  Link2,
  Mail,
  Minus,
  PenTool,
  Phone,
  ShieldCheck,
  Star,
  Type,
  Upload,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Type,
  AlignJustify,
  AlignLeft,
  Mail,
  Phone,
  Link2,
  Minus,
  EyeOff,
  Hash,
  CircleDot,
  CheckSquare,
  ChevronDownSquare,
  Star,
  Gauge,
  Calendar,
  Clock,
  Upload,
  PenTool,
  ShieldCheck,
  CreditCard,
  Heading,
};

export function PluginIcon({ name, className = 'h-4 w-4' }: { name: string; className?: string }) {
  const Icon = ICON_MAP[name] ?? Type;
  return <Icon className={className} />;
}
