export const FADE = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
}

// whole pixel lifts keep the pixel frames crisp, scaling would blur them
export const PRESS = {
  whileHover: { y: -3 },
}
