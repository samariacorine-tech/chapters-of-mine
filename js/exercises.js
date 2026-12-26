// The exercise library: muscle groups and built-in exercises with step-by-step instructions.

export const MUSCLES = {
  chest:     { name: 'Chest',      side: 'front' },
  shoulders: { name: 'Shoulders',  side: 'both' },
  biceps:    { name: 'Biceps',     side: 'front' },
  triceps:   { name: 'Triceps',    side: 'back' },
  forearms:  { name: 'Forearms',   side: 'both' },
  abs:       { name: 'Abs',        side: 'front' },
  obliques:  { name: 'Obliques',   side: 'front' },
  quads:     { name: 'Quads',      side: 'front' },
  adductors: { name: 'Inner Thighs', side: 'front' },
  traps:     { name: 'Traps',      side: 'back' },
  upperBack: { name: 'Upper Back', side: 'back' },
  lats:      { name: 'Lats',       side: 'back' },
  lowerBack: { name: 'Lower Back', side: 'back' },
  glutes:    { name: 'Glutes',     side: 'back' },
  hamstrings:{ name: 'Hamstrings', side: 'back' },
  calves:    { name: 'Calves',     side: 'both' }
};

export const GROUPS = {
  upper: { name: 'Upper Body', muscles: ['chest', 'shoulders', 'biceps', 'triceps', 'forearms', 'traps', 'upperBack', 'lats'] },
  core:  { name: 'Core',       muscles: ['abs', 'obliques', 'lowerBack'] },
  lower: { name: 'Lower Body', muscles: ['glutes', 'quads', 'hamstrings', 'adductors', 'calves'] }
};

export const EQUIPMENT = ['Body weight', 'Dumbbells', 'Barbell', 'Kettlebell', 'Resistance band', 'Machine', 'Cable', 'Mat'];

const ex = (id, name, equipment, primary, secondary, steps, kind = 'strength') => ({ id, name, equipment, primary, secondary, steps, kind, builtIn: true });

export const BUILT_IN = [
  // Chest
  ex('pushup', 'Push-Up', 'Body weight', ['chest'], ['shoulders', 'triceps', 'abs'], [
    'Place your hands a little wider than your shoulders, body in one straight line from head to heels.',
    'Lower your chest toward the floor, elbows angled about 45 degrees from your sides.',
    'Pause just above the floor, then press back up to straight arms.',
    'Make it easier with your knees on the floor; keep your hips in line either way.']),
  ex('db-bench', 'Dumbbell Bench Press', 'Dumbbells', ['chest'], ['shoulders', 'triceps'], [
    'Lie on a bench, feet flat, a dumbbell in each hand above your chest.',
    'Lower the weights slowly to the sides of your chest, elbows slightly tucked.',
    'Press back up until your arms are straight, bringing the dumbbells close together.']),
  ex('bb-bench', 'Barbell Bench Press', 'Barbell', ['chest'], ['shoulders', 'triceps'], [
    'Lie under the bar with your eyes below it, hands just wider than shoulder width.',
    'Unrack and lower the bar to your mid-chest with control.',
    'Press up and slightly back to straight arms. Use a spotter or safety bars for heavy sets.']),
  ex('db-fly', 'Dumbbell Fly', 'Dumbbells', ['chest'], ['shoulders'], [
    'Lie on a bench holding dumbbells above your chest, palms facing each other, elbows soft.',
    'Open your arms wide in an arc until you feel a stretch across your chest.',
    'Squeeze your chest to bring the weights back together above you.']),
  ex('incline-press', 'Incline Dumbbell Press', 'Dumbbells', ['chest', 'shoulders'], ['triceps'], [
    'Set a bench to a 30 to 45 degree incline and sit back with a dumbbell in each hand.',
    'Start with the weights at upper-chest height.',
    'Press up until your arms are straight, then lower slowly.']),
  // Shoulders
  ex('ohp', 'Overhead Press', 'Dumbbells', ['shoulders'], ['triceps', 'traps', 'abs'], [
    'Stand tall with dumbbells at shoulder height, palms forward, ribs down.',
    'Press the weights straight overhead until your arms are straight.',
    'Lower back to your shoulders with control. Avoid arching your lower back.']),
  ex('lateral-raise', 'Lateral Raise', 'Dumbbells', ['shoulders'], ['traps'], [
    'Stand with light dumbbells at your sides, elbows slightly bent.',
    'Raise your arms out to the sides to shoulder height, leading with the elbows.',
    'Lower slowly. Keep your shoulders away from your ears.']),
  ex('front-raise', 'Front Raise', 'Dumbbells', ['shoulders'], ['chest'], [
    'Hold dumbbells in front of your thighs.',
    'Raise them straight in front of you to shoulder height.',
    'Pause, then lower with control.']),
  ex('face-pull', 'Face Pull', 'Resistance band', ['shoulders', 'upperBack'], ['traps'], [
    'Anchor a band at face height and hold an end in each hand.',
    'Pull toward your face, elbows high, separating your hands as they come in.',
    'Squeeze your shoulder blades, then return slowly.']),
  // Arms
  ex('bicep-curl', 'Bicep Curl', 'Dumbbells', ['biceps'], ['forearms'], [
    'Stand with dumbbells at your sides, palms facing forward.',
    'Curl the weights toward your shoulders, keeping your elbows by your sides.',
    'Lower slowly all the way down.']),
  ex('hammer-curl', 'Hammer Curl', 'Dumbbells', ['biceps', 'forearms'], [], [
    'Hold dumbbells at your sides with palms facing each other.',
    'Curl up keeping your palms facing in.',
    'Lower with control.']),
  ex('tricep-dip', 'Bench Dip', 'Body weight', ['triceps'], ['chest', 'shoulders'], [
    'Sit on the edge of a bench, hands beside your hips, then slide your hips off.',
    'Bend your elbows straight back to lower your body.',
    'Press back up. Bend your knees to make it easier.']),
  ex('overhead-ext', 'Overhead Tricep Extension', 'Dumbbells', ['triceps'], [], [
    'Hold one dumbbell overhead with both hands.',
    'Bend your elbows to lower it behind your head, elbows pointing up.',
    'Straighten your arms to lift it back up.']),
  ex('kickback', 'Tricep Kickback', 'Dumbbells', ['triceps'], [], [
    'Hinge forward with a flat back, upper arm along your side, elbow bent.',
    'Straighten your arm behind you, squeezing the back of the arm.',
    'Return to bent with control.']),
  // Back
  ex('db-row', 'One-Arm Dumbbell Row', 'Dumbbells', ['lats', 'upperBack'], ['biceps', 'shoulders'], [
    'Place one knee and hand on a bench, back flat, dumbbell in the other hand.',
    'Pull the weight toward your hip, elbow close to your body.',
    'Lower until your arm is straight. Switch sides.']),
  ex('bent-row', 'Bent-Over Row', 'Barbell', ['upperBack', 'lats'], ['biceps', 'lowerBack'], [
    'Hinge at the hips with a flat back, holding the bar below your knees.',
    'Row the bar to your lower ribs, squeezing your shoulder blades.',
    'Lower with control.']),
  ex('lat-pulldown', 'Lat Pulldown', 'Machine', ['lats'], ['biceps', 'upperBack'], [
    'Sit at the machine and hold the bar a little wider than your shoulders.',
    'Pull the bar to your upper chest, leading with your elbows.',
    'Let it rise slowly until your arms are straight.']),
  ex('band-pull-apart', 'Band Pull-Apart', 'Resistance band', ['upperBack'], ['shoulders', 'traps'], [
    'Hold a band in front of you at shoulder height, arms straight.',
    'Pull your hands apart until the band touches your chest.',
    'Return slowly.']),
  ex('superman', 'Superman', 'Mat', ['lowerBack'], ['glutes', 'upperBack'], [
    'Lie face down with arms stretched overhead.',
    'Lift your arms, chest and legs a few inches off the floor.',
    'Hold for two seconds, then lower.']),
  ex('shrug', 'Shrug', 'Dumbbells', ['traps'], ['forearms'], [
    'Stand tall with heavy dumbbells at your sides.',
    'Lift your shoulders straight up toward your ears.',
    'Hold briefly, then lower.']),
  // Core
  ex('plank', 'Plank', 'Mat', ['abs'], ['obliques', 'shoulders', 'lowerBack'], [
    'Rest on your forearms and toes, elbows under your shoulders.',
    'Keep a straight line from head to heels; squeeze your glutes and brace your middle.',
    'Hold for the time set. Log the seconds as reps.']),
  ex('side-plank', 'Side Plank', 'Mat', ['obliques'], ['abs', 'shoulders', 'glutes'], [
    'Lie on your side, elbow under your shoulder, legs stacked.',
    'Lift your hips into a straight line.',
    'Hold, then switch sides.']),
  ex('crunch', 'Crunch', 'Mat', ['abs'], [], [
    'Lie on your back, knees bent, hands lightly behind your head.',
    'Curl your shoulders off the floor, ribs toward hips.',
    'Lower slowly without pulling on your neck.']),
  ex('dead-bug', 'Dead Bug', 'Mat', ['abs'], ['obliques'], [
    'Lie on your back with arms toward the ceiling and knees bent at 90 degrees.',
    'Lower one arm and the opposite leg toward the floor, lower back pressed down.',
    'Return and switch sides.']),
  ex('russian-twist', 'Russian Twist', 'Mat', ['obliques'], ['abs'], [
    'Sit with knees bent and lean back slightly, chest tall.',
    'Rotate your shoulders to one side, then the other, hands together.',
    'Lift your feet to make it harder.']),
  ex('bird-dog', 'Bird Dog', 'Mat', ['lowerBack', 'abs'], ['glutes', 'shoulders'], [
    'Start on hands and knees.',
    'Reach one arm forward and the opposite leg back, level with your body.',
    'Pause, return and switch sides.']),
  // Legs
  ex('squat', 'Body-Weight Squat', 'Body weight', ['quads', 'glutes'], ['hamstrings', 'adductors'], [
    'Stand with feet shoulder width apart, toes slightly out.',
    'Sit your hips back and down, knees tracking over your toes, chest up.',
    'Go as low as is comfortable, then stand up through your heels.']),
  ex('goblet-squat', 'Goblet Squat', 'Dumbbells', ['quads', 'glutes'], ['adductors', 'abs'], [
    'Hold one dumbbell or kettlebell at your chest.',
    'Squat down between your knees, elbows inside your knees at the bottom.',
    'Stand back up, keeping your chest tall.']),
  ex('bb-squat', 'Barbell Back Squat', 'Barbell', ['quads', 'glutes'], ['hamstrings', 'lowerBack', 'adductors'], [
    'Rest the bar on your upper back, hands just outside your shoulders.',
    'Brace, then sit down and back to at least thigh-parallel.',
    'Drive up through your whole foot. Use safety bars for heavy sets.']),
  ex('lunge', 'Reverse Lunge', 'Body weight', ['quads', 'glutes'], ['hamstrings', 'adductors'], [
    'Stand tall, then step one foot back.',
    'Lower until both knees are bent about 90 degrees.',
    'Push through the front heel to return. Switch legs.']),
  ex('rdl', 'Romanian Deadlift', 'Dumbbells', ['hamstrings', 'glutes'], ['lowerBack', 'forearms'], [
    'Stand holding dumbbells in front of your thighs, knees soft.',
    'Push your hips back and slide the weights down your legs with a flat back.',
    'Stop when you feel a stretch in your hamstrings, then stand up by squeezing your glutes.']),
  ex('deadlift', 'Deadlift', 'Barbell', ['hamstrings', 'glutes', 'lowerBack'], ['quads', 'traps', 'forearms'], [
    'Stand with the bar over your mid-foot, hands just outside your legs.',
    'Brace, flatten your back and push the floor away to stand up.',
    'Lower the bar by pushing your hips back. Keep it close to your legs.']),
  ex('glute-bridge', 'Glute Bridge', 'Mat', ['glutes'], ['hamstrings', 'lowerBack'], [
    'Lie on your back with knees bent and feet flat.',
    'Press through your heels to lift your hips until your body is straight from knees to shoulders.',
    'Squeeze for a second, then lower.']),
  ex('hip-thrust', 'Hip Thrust', 'Barbell', ['glutes'], ['hamstrings', 'quads'], [
    'Sit with your upper back against a bench, weight across your hips.',
    'Drive your hips up until your thighs are level with your body.',
    'Lower with control.']),
  ex('step-up', 'Step-Up', 'Dumbbells', ['quads', 'glutes'], ['calves', 'hamstrings'], [
    'Stand facing a sturdy box or step.',
    'Step up with one foot and drive through that heel to stand on top.',
    'Step down slowly and switch legs.']),
  ex('side-lunge', 'Side Lunge', 'Body weight', ['adductors', 'glutes'], ['quads'], [
    'Stand with feet wide.',
    'Shift your weight to one side, bending that knee and keeping the other leg straight.',
    'Push back to the middle and switch sides.']),
  ex('calf-raise', 'Calf Raise', 'Body weight', ['calves'], [], [
    'Stand with the balls of your feet on a step, heels hanging off.',
    'Rise up onto your toes as high as you can.',
    'Lower slowly below the step.']),
  ex('leg-curl', 'Leg Curl', 'Machine', ['hamstrings'], ['calves'], [
    'Set up the machine so the pad rests just above your heels.',
    'Curl your heels toward your glutes.',
    'Return slowly.']),
  ex('kb-swing', 'Kettlebell Swing', 'Kettlebell', ['glutes', 'hamstrings'], ['lowerBack', 'shoulders', 'abs'], [
    'Stand with feet wide, kettlebell on the floor in front of you.',
    'Hike it back between your legs, then snap your hips forward to swing it to chest height.',
    'Let it fall back and repeat. The power comes from your hips, not your arms.']),
  // Cardio and mobility
  ex('walk', 'Brisk Walk', 'Body weight', ['quads', 'calves'], ['glutes', 'hamstrings'], [
    'Walk at a pace where you can talk but not sing.',
    'Log minutes as reps and miles or kilometers as weight, if you like.'], 'cardio'),
  ex('jumping-jacks', 'Jumping Jacks', 'Body weight', ['calves', 'shoulders'], ['quads', 'glutes'], [
    'Stand with feet together and arms at your sides.',
    'Jump your feet apart as your arms rise overhead.',
    'Jump back to the start and repeat at a steady rhythm.'], 'cardio'),
  ex('mountain-climber', 'Mountain Climber', 'Body weight', ['abs'], ['shoulders', 'quads', 'obliques'], [
    'Start in a high plank.',
    'Drive one knee toward your chest, then switch legs quickly.',
    'Keep your hips low and your shoulders over your hands.'], 'cardio'),
  ex('cat-cow', 'Cat-Cow Stretch', 'Mat', ['lowerBack'], ['abs', 'upperBack'], [
    'Start on hands and knees.',
    'Breathe in as you drop your belly and lift your chest.',
    'Breathe out as you round your back toward the ceiling. Move slowly.'], 'mobility')
];

// Difficulty and a suggested starting plan for each built-in exercise.
const INTERMEDIATE = new Set(['bb-bench', 'incline-press', 'ohp', 'bent-row', 'bb-squat', 'deadlift', 'hip-thrust', 'kb-swing', 'tricep-dip', 'side-plank', 'mountain-climber', 'rdl', 'db-fly', 'overhead-ext']);
const HOLDS = { plank: 30, 'side-plank': 20 };
const MINUTES = { walk: 20 };
const HEAVY = new Set(['bb-bench', 'bb-squat', 'deadlift', 'bent-row', 'hip-thrust', 'ohp', 'incline-press', 'rdl']);

export function difficultyOf(e) {
  if (!e?.builtIn) return e?.difficulty || null;
  return INTERMEDIATE.has(e.id) ? 'Intermediate' : 'Beginner';
}

/** A sensible starting point: sets, reps (or seconds or minutes) and rest between sets. */
export function suggestion(e) {
  if (!e) return null;
  if (MINUTES[e.id]) return { sets: 1, amount: MINUTES[e.id], unit: 'minutes', rest: 0 };
  if (HOLDS[e.id]) return { sets: 3, amount: HOLDS[e.id], unit: 'seconds', rest: 45 };
  if (e.kind === 'cardio') return { sets: 3, amount: 30, unit: 'seconds', rest: 30 };
  if (e.kind === 'mobility') return { sets: 2, amount: 8, unit: 'reps', rest: 15 };
  if (HEAVY.has(e.id)) return { sets: 3, amount: 8, unit: 'reps', rest: 90 };
  return { sets: 3, amount: e.id === 'calf-raise' || e.id === 'crunch' ? 15 : 10, unit: 'reps', rest: 60 };
}
