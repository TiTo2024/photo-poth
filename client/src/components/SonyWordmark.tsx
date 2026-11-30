interface SonyWordmarkProps {
  reversed?: boolean
  className?: string
}

export function SonyWordmark({ reversed = false, className }: SonyWordmarkProps) {
  return (
    <img
      className={className}
      src={reversed ? '/assets/sony-white.png' : '/assets/sony-black.png'}
      alt="Sony"
    />
  )
}
