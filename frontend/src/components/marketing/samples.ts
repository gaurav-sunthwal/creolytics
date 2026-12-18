/** Invented creators for the landing page's previews only, which say so on the page. Never import this into the app. */
export type Sample = { id: string; name: string; handle: string; category: string; city: string; followers: number; views: number; engagement: number; quality: number; price: number; checkedBy: string; days: number };

const row = (id: string, name: string, handle: string, category: string, city: string, followers: number, views: number, engagement: number, quality: number, price: number, checkedBy = "", days = 0): Sample =>
  ({ id, name, handle, category, city, followers, views, engagement, quality, price, checkedBy, days });

/** The table under the headline. */
export const tableSamples = [
  row("arnav", "Arnav Dalvi", "arnav.respawn", "Gaming", "Delhi", 529800, 301300, 2.5, 77, 98000, "LI", 3),
  row("vidhi", "Vidhi Tiwari", "vidhi.reps", "Fitness", "Pune", 46300, 15800, 6.4, 80, 7000, "IP", 11),
  row("reyansh", "Reyansh Vaidya", "reyansh.moves", "Fitness", "Pune", 6500, 4400, 5.2, 83, 2500, "MN", 35),
  row("mahika", "Mahika Bhowmick", "mahika.corner", "Lifestyle", "Jaipur", 832500, 163200, 1, 33, 64500, "FS", 11),
  row("nitara", "Nitara Raizada", "nitarar.kohl", "Beauty", "Ahmedabad", 226500, 150800, 6.4, 91, 118500, "MN", 28),
  row("trisha", "Trisha Menon", "trisha.plays", "Gaming", "Hyderabad", 86200, 35200, 4.1, 80, 13500, "FS", 9),
];
export const vidhi = tableSamples[1];

/** The budget slider, cheapest first. */
export const budgetSamples = [
  row("ira", "Ira Lakhotia", "ira.respawn", "Gaming", "Chandigarh", 6400, 4100, 4.6, 85, 1500),
  row("prisha", "Prisha Tiwari", "prisha.respawn", "Gaming", "Chandigarh", 10700, 5100, 5.8, 79, 2000),
  row("advait", "Advait Dhingra", "advait.fits", "Fashion", "Indore", 16100, 4600, 6.1, 84, 2500),
  row("neel", "Neel Pathare", "neel.budgets", "Finance", "Indore", 9800, 7300, 6.8, 97, 6500),
  row("pihu", "Pihu Bhowmick", "pihu.offbeat", "Travel", "Indore", 27800, 21400, 4.6, 86, 10500),
  row("jai", "Jai Sethuraman", "jai.eats", "Food", "Surat", 36300, 27500, 6.1, 85, 12000),
  row("saanvi", "Saanvi Raizada", "saanvi.eats", "Food", "Kochi", 58500, 45500, 4, 88, 16000),
  row("mihir", "Mihir Hegde", "mihir.tinysteps", "Parenting", "Surat", 68200, 42100, 6.1, 90, 25000),
  row("aarohi", "Aarohi Jhaveri", "aarohi.paisa", "Finance", "Chandigarh", 93600, 30000, 5.3, 80, 29500),
  row("ishani", "Ishani Hegde", "ishani.notes", "Education", "Kochi", 252300, 142900, 4.7, 82, 57000),
];
