// Job registry. To add a job: create a file next to this one (copy barista.js),
// then import it here. Each run draws RUN_LENGTH of JOBS at random, then FINAL_JOB.
import barista from './barista.js';
import poet from './poet.js';
import callcenter from './callcenter.js';
import weather from './weather.js';
import accountant from './accountant.js';
import fortune from './fortune.js';
import manager from './manager.js';
import sommelier from './sommelier.js';
import dj from './dj.js';
import critic from './critic.js';
import promptEngineer from './promptEngineer.js';

export const JOBS = [barista, poet, callcenter, weather, accountant, fortune, manager, sommelier, dj, critic];
export const FINAL_JOB = promptEngineer;
