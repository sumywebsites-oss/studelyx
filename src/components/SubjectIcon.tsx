import { Atom, BadgeDollarSign, BookMarked, BookOpenText, Calculator, Castle, ChartNoAxesCombined, Dna, Dumbbell, Earth, FlaskConical, Globe2, Hammer, HeartHandshake, HeartPulse, Landmark, Languages, Laptop2, Leaf, Library, Microscope, Music2, Orbit, Paintbrush, Palette, Scale, ScrollText, Shield, Sigma, Trees, Triangle, UsersRound, Wrench, type LucideIcon } from 'lucide-react'

const icons: Record<string, LucideIcon> = {
  Atom, BadgeDollarSign, BookMarked, BookOpenText, Castle, Dna, FlaskConical, Globe2,
  HeartPulse, Landmark, Languages, Laptop2, Library, Palette, ScrollText, Sigma, Triangle, Wrench,
  Calculator, ChartNoAxesCombined, Dumbbell, Earth, Hammer, HeartHandshake, Leaf, Microscope,
  Music2, Orbit, Paintbrush, Scale, Shield, Trees, UsersRound,
}

export const subjectIconNames = Object.keys(icons)

export function SubjectIcon({ name, size = 20 }: { name: string; size?: number }) {
  const Icon = icons[name] ?? BookOpenText
  return <Icon size={size} aria-hidden="true" />
}
