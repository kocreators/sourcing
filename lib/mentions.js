// Shared by browser and server: @username tags in card messages.
// Dots are allowed inside a name but not at the end ("@sam." tags "sam").
export const MENTION_RE = /@([\w-]+(?:\.[\w-]+)*)/g

export const mentionsIn = (text) => [...new Set([...String(text || '').matchAll(MENTION_RE)].map((m) => m[1]))]

export const mentions = (card, username) =>
  Boolean(username) && (card.comments || []).some((c) => mentionsIn(c.text).includes(username))
