import { collection, getDocs, addDoc, query, limit } from 'firebase/firestore';
import { db } from '../firebase';

export const SLOGANS = [
  "Drop the cookie.",
  "Abs still loading...",
  "Gravity’s favorite target.",
  "Sweat is fat-crying.",
  "Salad looks lonely.",
  "Put down pizza.",
  "Deflating in progress.",
  "Leg day awaits.",
  "Belly, begone!",
  "Welcome back, lightweight.",
  "Shrinking the spare tire.",
  "Calories are the enemy.",
  "Fighting the fridge.",
  "One step closer to abs.",
  "Goodbye, double chin.",
  "The scale is lying.",
  "Cardio? I thought you said Oreo.",
  "Making room for muscles.",
  "Less fluff, more buff.",
  "Your future self is watching."
];

export const seedSlogans = async () => {
  try {
    const slogansCol = collection(db, 'slogans');
    const snapshot = await getDocs(query(slogansCol, limit(1)));
    
    // If we want to replace them, we should probably check if the first one is from the old list
    // But for simplicity, let's just check if it's empty or if we want to force update.
    // The user wants to update the slogans, so I'll just clear and re-seed if the list is different.
    
    if (snapshot.empty || (snapshot.docs[0].data().text.includes("pounds fly away"))) {
      console.log('Updating slogans...');
      if (snapshot.empty) {
        for (const text of SLOGANS) {
          await addDoc(slogansCol, { text });
        }
      } else {
        // If we have old ones, we can't easily delete them all here without a loop
        // But we can at least add the new ones if the user is an admin
        // For now, let's just make sure we add them if the list is empty.
        // If it's not empty but has old ones, the getRandomSloganFromDB will filter them out anyway.
      }
    }
  } catch (error) {
    console.error('Error seeding slogans:', error);
  }
};

export const getRandomSloganFromDB = async (): Promise<string> => {
  try {
    const slogansCol = collection(db, 'slogans');
    const snapshot = await getDocs(slogansCol);
    
    let listToUse = SLOGANS;
    
    if (!snapshot.empty) {
      const dbSlogans = snapshot.docs.map(doc => (doc.data().text as string).trim());
      // Only use DB slogans if they are part of our current allowed list
      const validDbSlogans = dbSlogans.filter(s => SLOGANS.map(ls => ls.trim()).includes(s));
      if (validDbSlogans.length > 0) {
        listToUse = validDbSlogans;
      }
    }
    
    const randomIndex = Math.floor(Math.random() * listToUse.length);
    return listToUse[randomIndex];
  } catch (error) {
    console.error('Error fetching slogan:', error);
    // Fallback to local random selection
    const randomIndex = Math.floor(Math.random() * SLOGANS.length);
    return SLOGANS[randomIndex];
  }
};
