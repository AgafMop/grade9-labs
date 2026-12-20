# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Primary: science teachers of 9th grade (Israeli schools, Hebrew, RTL). They reach the site to discover the virtual lab experiments built by the R&D division (אגף מו״פ) and to open one for a lesson, on classroom computers or on Meta Quest 3 headsets. Their first impression should be to be impressed by the worlds and the quality; opening an experiment follows from that.

## Product Purpose
A single home for all the grade-9 virtual lab experiments of אגף מו״פ. Each experiment is a story-driven 3D/VR game where students measure, fail, repeat and draw conclusions. The site shows every experiment with real presence and sends the teacher into it. Success: a teacher who lands on the site is impressed by the worlds in the first screen and opens an experiment.

## Positioning
These are not worksheets or simulations with sliders: each lab is a complete, art-directed world (a Mars base, a stunt studio in the desert, a neon bowling hall, a forest reserve) with a story, Hebrew voice and real measurement tasks, playable in a browser and in a headset.

## Operating Context
- Experiments are separate sites on GitHub Pages; the hub links out to them.
- Experiment 3 (גביע ניוטון) has a live class mode (shared lanes on a server) and a solo mode (`?solo`); the hub's main entry opens solo.
- Experiment 4 has a teacher page; the others do not yet.
- New experiments are added over time (four now).

## Capabilities and Constraints
- Static HTML/CSS, deployed on Vercel (project stemvrlabs, https://stemvrlabs.vercel.app; the old grade9-labs.vercel.app redirects to it); repo AgafMop/grade9-labs.
- Site name is fixed: "StemVrLabs" (no grade level; the site will grow beyond grade 9). Subtitle: "אגף מו״פ, מינהל חדשנות וטכנולוגיה".
- Each hero window carries its school subject below it (כימיה / פיזיקה / ביולוגיה) in ink-blue #2D4F86.
- Credits line is required: שלומי נויפלד, ד״ר אורנית מיימון, ד״ר איה חוואג׳ה, רגב טובים.
- Open decision: a later section with the creators' photos and content (assets not yet provided).

## Evidence on Hand
- Real screenshots of each world's 3D scene in `img/` (oxygen, stunt, newton, evo), captured from the live experiments.
- Experiment facts: name, science topic, story premise, devices (from the experiments' specs and READMEs).
- No testimonials, usage numbers, awards or curriculum-approval claims exist; do not invent them.

## Product Principles
- The experiments are the heroes; the site frames them and gets out of the way.
- Each experiment keeps its own world's identity; the hub never flattens them into identical tiles.
- One click from first screen to inside an experiment.
- Hebrew first, right to left, readable by teachers on a classroom projector as well as a laptop.
