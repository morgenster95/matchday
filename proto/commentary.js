// Live commentary: the same short lines are shown as text and spoken (ElevenLabs voice, one mp3 per line: audio/c/<kind>_<n>.mp3).
// No names or numbers inside the lines (the voice is recorded once), names and the score are on screen anyway.
// A line starts with an optional [emotion tag] for the voice; the text strips it. Which line is used depends on a seed, so a replay says the same thing.
export const LINES = {
  kickoff: ['[excited] And we are underway!', '[excited] Kick-off! Here we go.', 'The referee blows the whistle. Let the game begin!', '[excited] It is match time!', 'The ball is rolling. Ninety minutes of pixel football!', '[excited] We are live!'],
  second: ['The second half begins!', 'Back out they come. Forty-five minutes to go.', 'Second half under way. Anything can happen now.', '[excited] Restart! The second half is on.'],
  goal: ['[shouting] Goal! What a finish!', '[shouting] It is in! Goal!', '[excited] He does not miss! Goal!', '[shouting] Right in the corner! Goal!', '[excited] The keeper had no chance!', '[shouting] Goal! The net is shaking!', '[excited] Cool as ice. He puts it away!', '[shouting] What a strike!', '[excited] Clinical finish!', '[shouting] The crowd erupts! Goal!', '[excited] Low and hard! Goal!', '[shouting] Goal! Beautiful play and a perfect finish.', '[excited] A sweet left foot! Goal!', '[shouting] Goal in the corner! Unbelievable!', '[excited] He makes no mistake!', '[shouting] And it is a goal!'],
  goalAssist: ['[excited] Lovely pass and a great finish! Goal!', '[shouting] What teamwork! Goal!', '[excited] A perfect pass, and he scores!', '[shouting] Assist and goal! Brilliant!'],
  goalReal: ['[shouting] A real player scores! One of you!', '[excited] A real fan on the pitch, and he scores!', '[shouting] Somebody commented their way to glory! Goal!', '[excited] A player from the comments just scored!', '[shouting] Real player, real goal!'],
  goalLate: ['[shouting] A late goal! Unbelievable!', '[shouting] In the dying minutes! Goal!', '[shouting] Late, late goal! The crowd cannot believe it!', '[shouting] Drama! A goal right at the end!'],
  goalEqualiser: ['[shouting] Equaliser! They are back in it!', '[shouting] All square! They have levelled it!', '[excited] Back on level terms!', '[shouting] The comeback is on! It is level!', '[excited] They refuse to lose! Equaliser!'],
  goalLead: ['[shouting] They take the lead!', '[excited] Ahead! A big goal!', '[shouting] The lead is theirs!', '[excited] They go in front!', '[shouting] The go-ahead goal!'],
  goalRout: ['[excited] This is getting out of hand! Another goal!', '[excited] They are running away with it!', '[shouting] Another one! Too easy!'],
  bicycle: ['[shouting] Bicycle kick! What an acrobatic goal!', '[shouting] Unbelievable! He flies through the air and scores!', '[shouting] Overhead kick! A masterpiece!', '[shouting] Did you see that?! A bicycle kick!', '[shouting] Goal of the day! Upside down!'],
  header: ['[shouting] A diving header! Goal!', '[excited] He dives and heads it home!', '[shouting] Header! He meets the cross and scores!', '[excited] A superb flying header!'],
  chip: ['[excited] A chip over the keeper! Goal!', '[excited] Cheeky! He chips the keeper!', '[excited] A delicate touch. Over the keeper and in!', '[shouting] A little lob and it drops in!'],
  save: ['[excited] Save by the keeper!', '[excited] What a stop!', 'The keeper dives and saves!', '[excited] Brilliant save!', 'Not today! The keeper saves.', 'Safe hands. Great save.', '[excited] The keeper says no!', 'Shot saved! A big stop.', '[excited] A reflex save!', 'Excellent goalkeeping.'],
  miss: ['Wide! He misses the target.', 'Over the bar!', '[sighs] Close, but no goal.', 'So close! Just wide.', '[sighs] Oh no! He should have scored.', 'A big chance wasted.', 'Off target!', '[sighs] The shot sails past the post.', 'A half chance, but not on target.'],
  yellow: ['Yellow card.', 'He goes into the book.', 'The referee shows a yellow card.', 'A late tackle. Yellow card!', 'Foul. The referee has seen enough.', 'He is booked.', 'That challenge costs him a yellow card.', 'A cynical foul. Booked.'],
  injury: ['A player is down and needs treatment.', 'Trouble for the team. An injury.', 'The physio runs on.', '[sighs] He cannot continue. That looks painful.', 'Everyone holds their breath. A player is down.', '[sighs] Oh no, he is hurt.'],
  red: ['[shouting] Red card! He is sent off!', '[excited] The referee reaches for the red card. Off he goes!', '[sighs] That is a red card. His team is in trouble.', '[shouting] Straight red! A very costly challenge.'],
  offside: ['The flag is up. Offside.', 'Offside! The attack is stopped.', 'He was just too early. Offside.', 'The linesman raises the flag. Offside.'],
  tackle: ['[excited] A great tackle!', 'Brilliant timing. He wins the ball cleanly.', '[excited] What a challenge, right on time!', 'A strong tackle stops the attack.'],
  penalty: ['[excited] Penalty! A huge moment.', '[excited] The referee points to the spot. Penalty!', 'It is a penalty. The crowd holds its breath.', '[excited] Penalty kick. Cool heads needed now.'],
  hatTrick: ['[shouting] Hat-trick! Three goals for one player!', '[shouting] A hat-trick! He is unstoppable today!', '[shouting] Three goals! What a performance!'],
  halftime: ['Half time!', 'The whistle goes for half time.', 'Time for a break.', 'Forty-five minutes played. That is the first half.', 'Half time, and the fans can catch their breath.'],
  fullWin: ['[excited] Full time! A win!', 'It is over. Three points!', '[excited] Final whistle! They win it.', '[excited] Victory! That is it!', 'Full time. A good win.'],
  fullDraw: ['Full time! It ends level.', 'A draw! The points are shared.', 'Final whistle. Nobody could separate them.', 'Honours even at full time.'],
  filler: ['Patient build-up play.', 'A midfield battle. Neither side gives an inch.', 'A long ball forward. Cleared.', '[excited] The crowd is singing. What an atmosphere!', 'A throw-in.', 'Nice passing.', '[excited] A corner!', 'The ball goes out. Throw-in.', 'A fierce tackle in midfield.', 'A free kick in a dangerous position.', 'Great pace down the wing!', 'A through ball, but it is just too long.', 'The keeper gathers the ball safely.', 'The tempo is high. Both teams want it.', 'A cross comes in. Cleared away.', 'Pixel football at its best.', 'Somebody commented to be here. Now they are playing!', 'Comment your country on Instagram and join the match.'],
};
const hash = (s) => [...String(s)].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 2166136261);
export const strip = (t) => t.replace(/\[[^\]]*\]\s*/g, '');
// -> { text, id } ; id = file name of the spoken line: audio/c/<id>.mp3
export function say(kind, c = {}, seed = '') {
  const list = LINES[kind]; if (!list) return { text: '', id: '' };
  const i = hash(`${kind}:${seed}:${c.min || 0}:${c.p || ''}`) % list.length;
  return { text: strip(list[i]), id: `${kind}_${i}` };
}
export const COUNT = Object.values(LINES).reduce((s, l) => s + l.length, 0);
