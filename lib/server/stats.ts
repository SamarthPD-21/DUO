import type { Dashboard } from "../types";
import { loadDashboardData } from "./stats/load";
import { computeDashboard } from "./stats/compute";
import { shiftDate, todayInTz } from "./time";
export { todayInTz } from "./time";
export { levelForXp } from "./stats/compute";

const quotes = [
  ["It always seems impossible until it's done.", "Nelson Mandela"],
  [
    "Great things are done by a series of small things brought together.",
    "Vincent van Gogh",
  ],
  ["Well done is better than well said.", "Benjamin Franklin"],
  ["The secret of getting ahead is getting started.", "Mark Twain"],
  [
    "It does not matter how slowly you go as long as you do not stop.",
    "Confucius",
  ],
  ["Alone we can do so little; together we can do so much.", "Helen Keller"],
  [
    "Coming together is a beginning; keeping together is progress; working together is success.",
    "Henry Ford",
  ],
  ["None of us is as smart as all of us.", "Ken Blanchard"],
  ["The way to get started is to quit talking and begin doing.", "Walt Disney"],
  [
    "Success is the sum of small efforts, repeated day in and day out.",
    "Robert Collier",
  ],
  [
    "It is not that I'm so smart, but I stay with the questions much longer.",
    "Albert Einstein",
  ],
  ["If you can dream it, you can do it.", "Walt Disney"],
  ["The only way to do great work is to love what you do.", "Steve Jobs"],
  [
    "Genius is one percent inspiration and ninety-nine percent perspiration.",
    "Thomas Edison",
  ],
  ["There are no shortcuts to any place worth going.", "Beverly Sills"],
  [
    "Great things are not done by impulse, but by a series of small things brought together.",
    "Vincent van Gogh",
  ],
  ["Quality is not an act, it is a habit.", "Aristotle"],
  ["The future depends on what you do today.", "Mahatma Gandhi"],
  [
    "If you want to lift yourself up, lift up someone else.",
    "Booker T. Washington",
  ],
  [
    "Coming together is a beginning; staying together is progress; working together is success.",
    "Henry Ford",
  ],
  ["Learning never exhausts the mind.", "Leonardo da Vinci"],
  [
    "The beautiful thing about learning is that nobody can take it away from you.",
    "B.B. King",
  ],
  ["An investment in knowledge pays the best interest.", "Benjamin Franklin"],
  [
    "The secret of change is to focus all of your energy not on fighting the old, but on building the new.",
    "Socrates",
  ],
  [
    "Perseverance is not a long race; it is many short races one after the other.",
    "Walter Elliot",
  ],
  ["It always seems impossible until it is done.", "Nelson Mandela"],
  ["The harder I work, the luckier I get.", "Samuel Goldwyn"],
  [
    "If everyone is moving forward together, then success takes care of itself.",
    "Henry Ford",
  ],
  ["The expert in anything was once a beginner.", "Helen Hayes"],
  [
    "Success is not final, failure is not fatal: it is the courage to continue that counts.",
    "Winston Churchill",
  ],
];
export function quoteForDate(date: string) {
  const n = Number(date.replaceAll("-", ""));
  return {
    text: quotes[n % quotes.length][0],
    author: quotes[n % quotes.length][1],
  };
}

export function buildDashboard(requestedDate?: string): Dashboard {
  const today = requestedDate ?? todayInTz();
  const weekStart = shiftDate(today, -6);
  const heatStart = shiftDate(today, -83);
  const data = loadDashboardData(weekStart, today);
  return computeDashboard(data, today, weekStart, heatStart, quoteForDate(today));
}
