import { useState } from 'react'
import { tv } from '../i18n'
import { Activity, Bike, Cable, Cog, Dumbbell, PersonStanding, Weight } from 'lucide-react'

const tones: Record<string, string> = {
  胸: 'from-[#ffb08a] to-[#f15a22]', 背: 'from-[#9db6e8] to-[#4a6fb3]', 肩: 'from-[#c9b8ff] to-[#7d68d8]',
  手臂: 'from-[#ffd27a] to-[#e39b1b]', 腿: 'from-[#a9d9a0] to-[#4d9a5a]', 腹: 'from-[#ffc3c3] to-[#d9576b]',
  有氧: 'from-[#8fd3d6] to-[#2a8f94]', 二头: 'from-[#ffd27a] to-[#e39b1b]', 三头: 'from-[#ffd27a] to-[#e39b1b]', 其他: 'from-[#d6d9de] to-[#8b919a]'
}

function EquipmentIcon({ equipment, muscle, size }: { equipment: string; muscle: string; size: number }) {
  if (muscle === '有氧' || /单车|椭圆|跑步|登阶|滑雪/.test(equipment)) return /单车/.test(equipment) ? <Bike size={size} /> : <Activity size={size} />
  if (/哑铃|壶铃/.test(equipment)) return <Dumbbell size={size} />
  if (/杠铃|曲杆|六角杠|深蹲架/.test(equipment)) return <Weight size={size} />
  if (/绳索|弹力带|绳/.test(equipment)) return <Cable size={size} />
  if (/器械|史密斯|腿举|哈克|下拉机|划船机/.test(equipment)) return <Cog size={size} />
  return <PersonStanding size={size} />
}

/** Square exercise thumbnail: licensed image when available, otherwise a drawn tile by body part + equipment. */
export default function ExerciseThumb({ name, muscle, equipment, image, size = 64, className = '' }: { name: string; muscle: string; equipment: string; image?: string; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false)
  if (image && !failed) return <img src={image} alt={name} loading="lazy" onError={() => setFailed(true)} width={size} height={size} className={`shrink-0 rounded-2xl bg-white object-cover ${className}`} style={{ width: size, height: size }} />
  return <span className={`relative grid shrink-0 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br text-white ${tones[muscle] || tones.其他} ${className}`} style={{ width: size, height: size }}>
    <span className="absolute -right-3 -top-3 h-10 w-10 rounded-full bg-white/20" />
    <EquipmentIcon equipment={equipment} muscle={muscle} size={Math.round(size * .38)} />
    <span className="absolute bottom-1 left-1.5 text-[9px] font-medium text-white/85">{tv(muscle)}</span>
  </span>
}
