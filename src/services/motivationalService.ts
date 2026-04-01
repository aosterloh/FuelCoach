const insights = [
  // Motivational
  "Consistency is the key to high performance. Keep the streak alive!",
  "Your body is your most important equipment. Fuel it with precision.",
  "Every meal is an opportunity to get closer to your goal.",
  "Discipline is doing what needs to be done, even when you don't feel like it.",
  "Success is the sum of small efforts, repeated day in and day out.",
  "Fuel your ambition, not just your hunger.",
  "Progress is progress, no matter how small.",
  "Believe in the process, and the results will follow.",
  
  // Research-based / Educational
  "RESEARCH: High protein intake (1.6g-2.2g per kg) is proven to preserve lean muscle mass during weight loss.",
  "FACT: Added sugar triggers a dopamine response similar to addictive substances. Monitoring it is key to metabolic health.",
  "DID YOU KNOW? Fiber slows down glucose absorption, preventing insulin spikes and keeping your energy stable.",
  "COACH TIP: Drinking 500ml of water before meals can increase metabolic rate by up to 30% for over an hour.",
  "SCIENCE: Intermittent fasting can improve insulin sensitivity and promote cellular repair through autophagy.",
  "NUTRITION: Healthy fats (Omega-3s) are essential for brain function and hormone production. Don't fear the good fats.",
  "BIOHACK: Consuming protein at breakfast helps regulate appetite hormones like ghrelin throughout the entire day.",
  "METABOLIC FACT: Sleep deprivation can increase hunger hormones by 25%. Rest is as important as your diet."
];

export function getRandomInsight(): string {
  return insights[Math.floor(Math.random() * insights.length)];
}
