export const STAGES = [
  "Import Channel",
  "Extract DNA",
  "Niche Bending",
  "Choose Topic",
  "Write Script",
  "Image Prompts",
  "Export",
] as const

export type StageStatus = "approved" | "active" | "locked"

export const MINIMUM_RPM = 3

export const dna = [
  ["Hook pattern", "Contrarian question in first 6 seconds"],
  ["Core promise", "A small mental shift with an immediate payoff"],
  ["Narrative", "Problem -> tension -> visual proof -> simple rule"],
  ["Pacing", "New visual beat every 4-6 seconds"],
  ["Emotion", "Recognition -> discomfort -> relief -> agency"],
  ["Retention", "Open loop at 0:18, resolved near final third"],
]

export const topics = [
  { title: "Why Your Brain Avoids Easy Tasks", angle: "Make procrastination feel logical, then reversible.", fit: 96 },
  { title: "The Two-Minute Trap", angle: "Expose why quick wins can quietly block deep work.", fit: 89 },
  { title: "You Are Not Bad at Focusing", angle: "Reframe attention as an environment problem.", fit: 86 },
]

export type NicheBendingOpportunity = {
  niche: string
  description: string
  originalFormat: string
  formatFitReason: string
  viralPotential: number
  blueOceanScore: number
  novelty: number
  audiencePotential: number
  exampleAngles: string[]
}

export const scriptContent = "You have a task that would take ten minutes. You know it is simple. You know you can do it. And yet you are doing everything except that task. You are checking your phone. You are opening the fridge. You are reorganizing your desk for the third time this week. Why does your brain fight such a small thing?\n\nThis is not laziness. Laziness means you do not want to do anything. But you do want to do this task. You feel bad about not doing it. You are actively avoiding something you actually want to finish. That contradiction is the key to understanding procrastination.\n\nYour brain has an ancient system designed to keep you safe. Thousands of years ago, if you saw a lion, you did not think about it. You ran. Your brain decided in milliseconds that survival was more important than anything else. That system still exists. But today, the lion is not a lion. The lion is a blank page. The lion is an email you need to send. The lion is a decision you need to make.\n\nYour brain sees uncertainty and treats it as danger. Every new task comes with the possibility of failure. What if you do it wrong? What if it takes longer than expected? What if it looks stupid? These questions trigger the same neural pathways that a saber-toothed tiger triggered. And your brain says run. So you run to your phone. You run to the fridge. You run to anything that feels safe and familiar.\n\nThis is called the procrastination loop. It starts with a trigger. You see the task. Then comes the feeling. Anxiety, overwhelm, boredom, or confusion. Then comes the response. You avoid the task and do something comfortable. Then comes the relief. The anxiety goes away instantly. And that relief reinforces the habit. Your brain learns that avoiding the task feels good. So next time, it avoids faster.\n\nThis is why willpower does not work. Willpower asks you to fight your ancient survival instincts with sheer force. And you will lose that fight every single time. Your survival instincts are millions of years old. Your willpower is a relatively new brain feature that tires out like a muscle. So what actually works?\n\nThe first strategy is to lower the stakes. Your brain resists because it thinks the task is huge. So make it tiny. Do not write the whole report. Write one sentence. Do not clean the entire room. Throw away one piece of trash. Do not start the full workout. Put on your shoes. The goal is to make the first action so small that your brain does not feel threatened.\n\nThe second strategy is to use the five-second rule. When you feel the urge to avoid, count backward from five. Five, four, three, two, one. Then move. This interrupts the procrastination loop before your brain can talk you out of it. The counting shifts your brain from the emotional center to the thinking center. It gives you a window of action before fear takes over.\n\nThe third strategy is to schedule your procrastination. Give yourself permission to avoid the task, but only at a specific time. Tell yourself you will procrastinate from three to three fifteen. Then work until three. This paradoxically makes it easier to start because you know you will get a break. And often once you start, you keep going past the scheduled break.\n\nThe fourth strategy is to change your environment. Your brain associates different places with different behaviors. If you always scroll on your phone in your bedroom, your bedroom becomes a scrolling trigger. If you always work at a specific desk, that desk becomes a work trigger. Separate your spaces. Work in one place. Relax in another. Let the environment do the heavy lifting for you.\n\nThe fifth strategy is to make the costs of not doing the task visible right now. Procrastination works because the cost is delayed. You do not feel the consequence today. So make it immediate. Tell someone you will finish by tonight. Put money on the line. Use a commitment device. When the cost of not doing becomes higher than the discomfort of doing, you move.\n\nNow let me tell you what happens when you apply these strategies. You sit down to write one sentence. That sentence turns into a paragraph. You put on your shoes and end up walking for thirty minutes. You start working at nine and forget to take your three o clock break. The resistance that felt so real before you started vanishes within the first two minutes of action.\n\nThis is the most important thing to understand about procrastination. The feeling of resistance is highest before you start and disappears moments after you begin. You are not avoiding the work. You are avoiding the feeling of starting. Once you are in motion, the anxiety dissolves. Your brain realizes there is no tiger. The task is safe. And you wonder why you waited so long.\n\nSo here is your assignment. Pick one task you are avoiding right now. Just one. Make it as small as possible. Remove all friction. Count down from five. And start before your brain has time to argue. The first step is the only hard step. After that, you are not deciding anymore. You are just doing. And doing is always easier than deciding to do."

export function parseSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function splitIntoChunks(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text]
  const words = text.split(/\s+/)
  const chunks = []
  let current = ""
  for (const word of words) {
    const test = current ? current + " " + word : word
    if (test.length > maxChars && current) {
      chunks.push(current)
      current = word
    } else {
      current = test
    }
  }
  if (current) chunks.push(current)
  return chunks
}

export function createPrompt(scene: string) {
  return "stickmen cartoon style, pure white background, no text, only characters colored, " + scene + ", stickman animation atmosphere"
}

export type PromptItem = { text: string; charCount: number }
export type PromptValidation = { sentence: string; prompts: PromptItem[]; valid: boolean }

export function validatePrompts(sentences: string[]): PromptValidation[] {
  return sentences.map((sentence) => {
    const chunks = splitIntoChunks(sentence, 50)
    const prompts = chunks.map((chunk) => {
      const text = createPrompt(chunk)
      return { text, charCount: chunk.length }
    })
    return { sentence, prompts, valid: prompts.every((p) => p.charCount <= 50) }
  })
}