<p align="center">
  <img src="images/banner.svg" alt="Codex: one standard, pushed to every model and aligned in bulk" width="100%">
</p>

<p align="center">
  <b>Codex</b> is a Revit add-in built on one idea: set the standard, push it to every model in bulk, and align
  every model to it in bulk. On top of that it gives the people using it tools and workflows that were out of
  reach before.
</p>

<p align="center">
  <a href="#toolkit">Toolkit</a> ·
  <a href="#why-codex">Why Codex</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#standards-set-once-push-to-every-model">Standards</a> ·
  <a href="#project-align-and-report-in-bulk">Project</a> ·
  <a href="#develop-tools-and-workflows">Develop</a> ·
  <a href="#case-studies">Case studies</a> ·
  <a href="#case-study-a-curtain-family-from-a-picture-with-claude">Claude + MCP</a> ·
  <a href="#roadmap">Roadmap</a>
</p>

---

## Toolkit

<a href="https://aabc-ptyltd.github.io/codex_stripped/board/"><img src="images/toolkit-board.png" alt="Codex toolkit board: every tool family with its releases, the time with the tool and the time by hand" width="100%"></a>

**[Open the live board](https://aabc-ptyltd.github.io/codex_stripped/board/)**: every tool in the current release, grouped
by family. Each card shows the releases, the time with the tool and, below the line, the same task by hand. On the
right, every release plotted over time. Click a family or a tool to see what it does. It is a read-only copy,
refreshed with each release.

**Time saved.** Every tool is measured against the manual task it replaces, so the board doubles as the record of
time saved: what a task took by hand, and what it takes now.

| Task | By hand | With Codex |
|---|---|---|
| Rhino panels to Revit | 8 hours | 5 minutes for 200 panels |
| Floor shaping and landscape points | 2 hours | 1 minute for 5,000 points |

Figures from the October 2026 benchmarks. More tools are being measured.

## Why Codex

Every office has a standard, and almost every project drifts from it. Types are renamed, values are typed by hand,
a new model starts from an old template, and the gaps show up late, one model at a time, checked by hand.

Codex started as a way of seeing where that happens. Every file on a project (emails, meeting notes, building
codes, delivery plans, office standards, precedents, research, screen recordings, sketches and models) is mapped in
[Obsidian](https://obsidian.md), each one a note linked to the others, so the connections are found and tracked as
the project moves. The vault lives in OneDrive, so the map is always at hand, on any machine. In the graph below each cluster is a topic, and the busiest ones are the tasks that came up again
and again.

<p align="center"><img src="images/obsidian-graph.png" alt="A graph of every file on a project, linked as notes: clusters of sources around shared topics" width="70%"></p>

<img src="images/origin-map.svg" alt="Project files connect to the patterns that kept repeating, and each pattern became a part of Codex" width="100%">

Every part of Codex is one of those patterns made into a tool, and they all lead back to the standard. Codex turns
the standard into something that is **set once, pushed to models in bulk and aligned in bulk**. The scale changes, the principles do not: a single project held to the company standard, and an intense BIM project
with more than 50 models, are distributed and aligned in exactly the same way.

Codex rests on three principles:

1. **Set the standard.** Company, region and project each set their own part, and each publishes it as a version.
2. **Push and align in bulk.** A published standard goes to every model linked to the project. Project then checks,
   aligns and reports every model against it at once, whether that is one model or fifty.
3. **Develop.** Published tools for every stage of the work, and room to get creative: with an MCP server inside
   Revit, a user can script a task in the live model, save it as a workflow, and send and receive workflows through
   the same distribution as the standard.

## How it works

<img src="images/overview.svg" alt="How Codex works: set the standard, push and align it in bulk, develop with tools and workflows" width="100%">

<img src="images/architecture.svg" alt="Codex architecture: sources, Codex pages, add-in, Revit, standards and the MCP server" width="100%">

- **Pages in Revit.** Every tool is a web page in a WebView2 pane docked in Revit, so the interface is fast to change
  and the same in Revit 2024 and 2027.
- **A safe bridge.** Pages, and scripts through the MCP server, send requests to the add-in, which runs them in Revit
  through one ExternalEvent queue as normal Revit transactions.
- **Native output.** The result is ordinary Revit content: walls, floors, areas and families of the right category,
  not imported meshes.
- **All local.** Nothing is hosted online. The MCP server listens on the user's own machine only.

## Standards: set once, push to every model

<img src="images/standards-flow.svg" alt="Standards flow: company, region and project tiers, pulled through and published to every model" width="100%">

A standard is set in three tiers, and each tier sets only what belongs to it:

- **Company** sets what every project shares: title blocks and view templates, parameters, naming, area rules and
  work stages.
- **Region** adds what the region needs: the types on the control file's board, CAD layer rules and the building
  code. Everything from the company pulls through; the region changes only what it must.
- **Project** adds the project's own record: setup and shared coordinates, BEP, delivery plan (MIDP and TIDP),
  requirements, information level, level names, worksets and the sets published to ACC.

Each tier is drafted, then **published** as a numbered version. **Send to models** moves the project to the new
revision, and every model of the project is checked against it at its next Re-check. A new model joins the project
and follows the same standard, so the standard scales with the work. The steps are the same for one project against
the company standard and for a project of more than 50 models: publish once, send once, and every model follows.
Some parts are frozen in the version, some are read live from their file, so a change to a live source needs no new
publish.

<img src="images/standards.png" alt="Standards page: what each tier sets and what pulls through" width="100%">

### Approve a value once

On one live project, 2,523 walls carried the same mark when only one wall had earned it. One wrong value travels
far, so in Codex a value is approved once, in the tier that owns it, and every model takes it from there. The
company, the region and the project each own their part of the standard, so every value has one place where it is
set and approved.

<img src="images/regional-alignment.png" alt="Alignment against the region's building code: each clause checked in the model, with the failing guard rail shown in 3D" width="100%">

The region tier carries the building code. Every clause that can be measured in the model is checked, with its
evidence and a 3D view of what fails: here one guard rail at 900 mm against a 1050 mm minimum. A clause the model
cannot answer yet is shown as not measured, never as a pass.

## Project: align and report in bulk

<img src="images/project-cycle.svg" alt="Project cycle: check, fix, deliver and report, across the work stages" width="100%">

Project is the review, alignment and reporting tool, and it works on the whole project, not one model at a time.
Open a model and Codex finds its project, and the project finds its standard. **Alignment** checks the model against
it: types, naming, worksets, information level, the delivery plan and the building code. **Fixes** lists every gap
with its cause and the action that fixes it. A batch **Re-check** runs every model of the project in one pass.
**Timeline** and **Delivery** track each model's steps against the stage's submission. **Project status** reports it
all, with a snapshot per model and an exported report.

Each project moves through its **work stages** (Concept, Schematic, Detailed and Technical Design, Construction
Documentation). Each stage asks for its own information level, drawings and submission; moving stage lists the gaps
and never blocks.

<img src="images/project-setup.png" alt="Start: the project, its standard, its template and its stage, set once per model" width="100%">

**Start** sets this up once per model: the project, its standard, the template it starts from and the stage it is at.

<p align="center"><img src="images/project-identity.png" alt="Project identity: seven Project Information values differ from the standard; write them now in one Undo step, not now, or never for this model" width="60%"></p>

**Identity** is part of the standard too. When a model's Project Information (name, client, address, number)
differs from it, Codex lists the values and offers to write them: one Undo step, a receipt kept with the model's
Codex data, and nothing else in the model changes.

### The power of reporting

<img src="images/report-snapshot.png" alt="Model snapshot from a stage report: checks against the standard, building code clauses, what to fix first and the shared coordinates" width="100%">

**Project status** turns every check into a report, read from each model's last capture, so no model is opened to
make it. At the close-out of a concept stage on a 36-model project, the report set every deliverable on the agreed
list against what was issued, scored all 36 models against the standard, and gave each model a snapshot page like
the one above: its checks with the main cause of each gap, the building code clause by clause, the shared
coordinates and the four things to fix first.

## Develop: tools and workflows

Develop is the fun part, and it is about the user. It holds the tools published to your project, and the
workflows: tasks you script once in the live model and then share, so the whole team can run them.

### One page: tools on the left, workflows on the right

<img src="images/development-page.png" alt="Development page: the workflow route across the top, published tools by section on the left, and every workflow on the right" width="100%">

The Development page shows everything at once, with nothing hidden in tabs:

- **Across the top, the route a workflow travels.** *Do it in Ask* (try a task on the live model), then *Yours* (save
  it as a workflow, only you see it), then *Published* (to the project, region or company) or the *Case studies*
  that come with Codex. Each step shows its count, and the five sections show how many workflows each one holds.
  Click a step or a section to jump to it.
- **On the left, the published tools by section:** Plan, Bring in, Develop, Document and Landscape, each in its own
  colour, with how many tools and how many workflows it has.
- **On the right, every workflow**, in the order it travels: yours, published, then the case studies. Each row says
  what it does, its section, and whether it only reads the model or changes it. The play button runs it in Ask.
- **The two sides are linked.** Point at a section and its workflows light up; point at a workflow and its section
  and its steps on the route light up. Click a workflow to open its detail: what it asks, its steps, the only tools
  it may use, what it never does, and who published each version.

Like the standard, tools and workflows are published once and reach everyone on the project. The tools, in the
order a project uses them:

| Step | Tools |
|---|---|
| **1 Start** | Start: project, standard, template and stage for the model. Codex Setup, Update Codex. |
| **2 Plan** | Planning: room programme by level, adjacencies, planning boxes. Library: room standards in every size. |
| **3 Bring in** | GeometryConvert: SketchUp, Rhino and CAD to native Revit. CadConvert: CAD plans and masterplan scope. |
| **4 Develop** | Areas: generate and check areas against the area rules. Panelisation. RockSculpt. Capture. |
| **5 Document** | Sheets: detail sheets, views and annotation. Review. |
| **Project** | Alignment, Re-check, Fixes, Timeline, Delivery, Project status, Export report. |
| **Standards** | Company, region and project standards; publish and send to models. |
| **Viewers** | 3D geometry viewer, glTF viewer, JSON inspector, plan viewer. |
| **Workflows** | Ask in Revit, the workflow library, Save as workflow and Publish. |

### Case studies

#### 1. Stairs captured with their detailing

<img src="images/capture-stair.gif" alt="Planning boxes in Revit become stairs from the library standard, then enlarged plans and sections on sheets" width="100%">

**Capture** reads a finished part of a past project as evidence, measures its real content and turns it into a
library standard after review. It never changes the source model. Stairs show how far that goes: a stair core is
captured with its detailing attached, so the standard carries the flights, landings and railings and also the way
the stair is documented.

Place a planning box where the stair goes, and **Get Geometry** builds the stair to fit the box: in the recording,
six flights with their railings, turned to the box. **Detail Sheet** then documents it in one step: a plan for every
level, the section with its annotation, dimensions and two sheets. Four more boxes of different heights follow, each
built and documented the same way, and moving a box and running it again replaces the old views.

<img src="images/capture-stair-plans.png" alt="Enlarged stair plans for every level, from basement to level 04, generated from the stair standard" width="100%">

<p align="center"><img src="images/capture-stair-glb.gif" alt="The captured stair as a 3D reference with its services, turning in the viewer" width="50%"></p>

The same stair also travels as a 3D reference, here with its services, to turn and check before it is placed.

#### 2. Rhino panels to Revit families

<img src="images/rhino-to-revit.gif" alt="Rhino surface converted to a Revit panel family, then reviewed" width="100%">

Select a linked Rhino surface, choose the family category and layer build-up, and convert. Codex builds the panel
families, places them at the source position and opens **Panel Review**: every panel's size, face area, rise and
form, ready to schedule or export. **8 hours by hand, 5 minutes for 200 panels.**

<img src="images/panelisation.png" alt="Panelisation page in Codex" width="100%">

#### 3. SketchUp, Rhino and CAD into native Revit

<img src="images/geometryconvert-floors.gif" alt="GeometryConvert: a SketchUp floor pattern selected, matched to the project's floor types and built as Revit floors" width="100%">

**GeometryConvert** opens the source model in a 3D preview inside Revit. Pick the usable geometry, leave the site
context behind and say what each object should become. Above, a floor pattern drawn in SketchUp becomes Revit
floors: the hatches are selected, each SketchUp material is matched to a floor type from the project's control
file, and Revit builds them in place.

<img src="images/geometryconvert-select.png" alt="GeometryConvert: 73,864 SketchUp objects in a 3D preview, one object selected for conversion" width="100%">

Plan linework and 3D walls become Revit walls, slabs become floors, ceilings or roofs, and everything else becomes a
loadable family of the right category. Heavy objects show as boxes until they are prepared in full, so a source of
73,864 objects stays quick.

<p align="center"><img src="images/geometryconvert-build.png" alt="Building in Revit: 49 families, reusing any already built from the same SketchUp objects" width="70%"></p>

Revit builds each family once and reuses it, places the elements, and links what cannot be built cleanly as
SketchUp faces, so nothing is lost.

#### 4. Areas from the architect's rooms

The area plan is checked work that comes back at every stage. Codex builds an Area Scheme on a level from the
architect's rooms, by the project's area rules, and ends with a count you can trust.

<img src="images/areas-ask.png" alt="Ask after an area build: 39 areas built in one Apply, 17 roofed spaces without a room flagged, and a count check of the level" width="100%">

In this run 39 areas were built in one Apply. Seventeen roofed spaces with no room became red flags that count in no
total, and the sum was checked: 39 built, 17 flags and 6 already there make the 62 on the level. On one project,
areas were generated 240 times across the GFA, BUA and NIA schemes.

#### 5. A library of solved rooms

<p align="center"><img src="images/library-3d.gif" alt="Laundry room standard turning in the 3D reference viewer" width="80%"></p>

Every room the office has solved (laundries, kitchens, bathrooms, bars, back of house) at every size it comes in.
Each size carries its 2D plan, its native Revit content and a 3D reference you can turn, cut and dimension.

<img src="images/library-revit.png" alt="Library open inside Revit: the 25 m² bathroom standard as a 3D reference, ready to add to the programme or place as a planning box" width="100%">

Choose a size, add it to the room programme or place a planning box in Revit, then drop in the plan or the geometry.
Move a box and run it again: the content follows.

<img src="images/library.png" alt="Room standards library" width="100%">

#### 6. Landscape: rocks, terraces and water edges

<img src="images/rocksculpt-wall.png" alt="Rock terraces and water features built with RockSculpt" width="100%">

**RockSculpt** turns a sketch of terraces and water edges into layered natural rock in Revit. Each rock grows from a
simple cage: set the size, taper and lean, try seeds, then accept. Every rock comes at three levels of detail, so the
model stays light. Rocks can also be scattered from a source model or used as cladding.
**Floor shaping: 2 hours by hand, 1 minute for 5,000 points.**

<img src="images/rocksculpt.png" alt="RockSculpt page in Codex" width="100%">

### Workflows: script it, save it, share it

<img src="images/workflow-library.svg" alt="Workflows: script a task in the live model, save it, and send and receive it through the same tiers as the standard" width="100%">

The published tools cover what every project needs. Workflows cover what only you thought of. Codex runs an MCP
server inside Revit, so a user can try an idea straight on the live model, in plain words, without setting up a
scripting environment. When it works, it is saved as a **workflow** and runs the same way next time, for anyone.
Workflows are sent and received like the standard itself:

- **Your own.** Click **Save as workflow** after a task went well, and it is yours.
- **Your team's.** A manager publishes a workflow to the project, region or company, and everyone there gets it with
  their next standards sync.
- **Ready-made.** Nine case-study workflows ship with Codex, listed below.
- **An open library** where users share and improve each other's workflows. *Planned.*

Every workflow is re-checked against the project's standard, like any other work in the model.

#### Script it in the live model

<img src="images/mcp-ask.png" alt="Ask inside Revit: tracing a sketch into outlines, with Apply or Skip before anything changes" width="100%">

**Ask** is a chat window docked in Revit, connected to Codex's own
[Model Context Protocol](https://modelcontextprotocol.io) server. Describe the task, paste a sketch, and try it on
the live model. Above, a landscape sketch is traced into 901 pebble outlines. Ideas that used to need a developer,
or were never tried, are now an afternoon's work, and they stay safe:

- Each change is one named step and one Undo. Edits run as a dry run first, with an Apply or Skip card.
- If Revit would delete anything the edit did not ask for, the edit is rolled back. Elements another user owns are
  never changed, and every edit is logged.
- The server listens on the user's own machine only, with a new key for each Revit session.

#### What a workflow is

A workflow is one small file, readable by a person and exact for the server:

| Part | What it holds |
|---|---|
| **What and when** | What the workflow does in plain words, and the phrases that suggest it in Ask. |
| **Inputs** | What it asks before it starts, such as the level or the room. |
| **Tools** | The only Codex tools it may call. While it runs, any other call is refused. |
| **Steps** | The steps, in order, written so a manager can read and review them. |
| **Never** | What it will not do, stated up front. |
| **Version** | Published versions are frozen with a checksum, the author and the date, and never overwritten. |

Each change a workflow makes is named after it in Revit's Undo list and in the edit log. Elements Codex made are
kept in a ledger, so a later workflow can find them and change them again instead of starting over.

#### Where workflows are saved and how they run

Workflows live on the same Development page as the tools, on the right, grouped by where they are on their route:

- **Yours, not published.** Saved from Ask with **Save as workflow**. The steps that worked become its steps, and the
  values you gave become questions for next time. Only you see them.
- **Publish.** Choose its section, the project, region or company, a version and a note. It becomes a frozen version,
  leaves Yours and joins Published under its section, where the tools of that section show its count.
- **Published.** What is shared to your project, region and company, each with its section, its version and whether
  it reads only or changes the model.
- **Case studies.** Ready made, they come with Codex.
- **Run in Ask** starts any of them, from its row or its detail.

<img src="images/workflow-in-action.gif" alt="A workflow in action: one line in Ask starts Services below the ceiling, which works through its steps to a close-up 3D axo" width="100%">

In Ask, type **/** to pick a workflow, or say what you need and the one that fits is offered. Once one starts, it
asks for its inputs, follows its steps and may use only its own tools. Above, one line of text starts the ceiling
workflow from the example below, and it ends on its close-up 3D axo, with buttons to select the ceiling or the
linked elements in Revit.

#### Ready-made workflows

| Workflow | What it does |
|---|---|
| Landscape sketch to floors | A sketch placed in a plan becomes floors, traced with arcs, built in one Undo, ready to shape. |
| Trace a sketch into floors | Traces a sketch image and builds a floor for each closed outline. |
| Image behind a plan | Puts the image behind the model and makes the floors see-through, to check the trace. |
| Area plan from scratch | From rooms to a checked area plan, by the project's area standard, level by level. |
| Build areas for a level | Builds one Area Scheme on one level from the architect's rooms. |
| Classify rooms by area category | Every room by its area class, with totals and what fell back. Reads only. |
| Explain the model's alignment | Where the model stands against its standard and how each gap is resolved. Reads only. |
| Model health before issue | Alignment, warnings, links, worksets and what a cleanup would remove. Reads only. |
| Model cleanup, dry run | What the cleanup would remove, without removing anything. |

#### Example: services below the ceiling

A coordination question that usually means cutting section after section: **which services in the linked
engineering models hang below the ceilings, and by how much?** On a large live project it was scripted on one
model, saved, then published to the project as a team workflow for everyone.

<img src="images/workflow-ceiling.png" alt="Workflow output: a sheeted section with a teal box round a ceiling zone, and the close-up underneath showing sprinkler drops ending below the ceiling" width="100%">

What the workflow does, every time in the same form:

1. Asks for the area: the whole model, a level or a room.
2. Checks every loaded engineering link (ducts, pipes, cable trays, sprinklers) against the ceilings, baffles and
   soffits above them, sampled every 500 mm along each run. Drops and sprinkler heads are reported apart.
3. Groups the results into clusters and writes a fixed report: one row per cluster with the level, the service, how
   far below the ceiling it sits, element ids and IFC GUIDs for the coordination tool, and the ceiling it clashes with.
4. Says what it left out and what it could not check, such as a link that is not loaded.
5. Takes two pictures per cluster: the sheeted section or ceiling plan with a teal box round the area and the
   close-up underneath (above), and a close-up 3D axo from the person's own 3D view.
6. Offers to select the ceilings or the linked elements in Revit.

It only reads the model. The one thing it changes is the section box of the person's own 3D view, and it offers to
undo that. In the example above, the sprinkler drops end 155 to 573 mm below the ceiling, and the same check found a
1000 x 700 supply duct passing up through it.

### Case study: a curtain family from a picture, with Claude

<img src="images/codex-mcp-family.gif" alt="Claude and the Codex MCP server: generated totem models are pasted into a chat, Claude reads how GeometryConvert builds families, then builds a curtain panel family and places it as a screen wall in Revit" width="100%">

*Sped up. [Watch the video (MP4)](images/codex-mcp-family.mp4).*

The same MCP server that runs Ask also connects to Claude on the desktop. Here a designer found a reference picture
of carved totems, generated a few 3D versions in an image-to-3D tool, pasted them into Claude and wrote one line:
*"In my Revit project, please use GeometryConvert logic and create this as a curtain family in my opened project."*

What Claude did through Codex:

1. **Checked Revit first.** Which Revit is open, which model, and whether the 3D file was on disk. It was not, so it
   modelled the four totems as solids from the pictures instead.
2. **Learned the house way before building.** It read how GeometryConvert builds families: the family template, the
   origin and the parameters Codex families use. Then it built the totems through that same route.
3. **Recovered from known failures.** Nine of the first 48 solids failed on boolean joins. Revolved bodies do not take
   planar cuts, so it rebuilt the parts as overlapping solids without booleans: 73 forms, no failures.
4. **Placed it and looked.** A curtain wall of four 350 mm panels, Totem 1 to 4, then a named 3D axo to check it.
   It saw that the cross pieces read like thin propellers, rebuilt them as rounded fins, and replaced the family,
   its type and the wall in one transaction.
5. **Left a real family.** The wall repeats every 1400 mm, a bay at the end shows only the totems that fit, the
   totems stretch or stop with the wall height, and the materials are type parameters. The families are saved in
   the Codex family folder for the next project.

#### Why it works: the MCP is backed by tested code

A language model writing Revit code from nothing gets a lot wrong: the wrong template, the wrong units, transactions
left open, geometry Revit refuses. Codex does not ask it to start from nothing.

- **Tested routes, not improvised ones.** Every Codex tool wraps code that already runs in the published tools:
  GeometryConvert's family builder, the standards checks, the alignment, the area builder. The model chooses and
  combines proven steps, so far more attempts work the first time.
- **Read before write.** Tools to read the model, the standard and how a Codex tool does its job come first. The
  model works the way Codex works, so its result fits the standard instead of fighting it.
- **Same rules every time.** Names, origins, parameters and materials follow the Codex conventions, so a family made
  in a chat behaves like any other Codex family.
- **Look, then fix.** The model checks its own work with pictures from named 3D views and sheets, and corrects what
  looks wrong before handing over.
- **Safe by design.** Each change is one named step and one Undo, unexpected deletions roll the edit back, and the
  server listens on the user's own machine only.
- **Repeatable.** When a run like this goes well, it is saved as a workflow and published like the standard, so the
  next person gets the tested steps, not a blank chat.

## Roadmap

<img src="images/roadmap-acc-issues.png" alt="BCF issues preview: 16 topics by status, one in dispute, with its 3D viewpoint and comments" width="100%">

- **Issues from Autodesk Construction Cloud.** A first preview already reads a BCF file: every topic by status, with
  its viewpoint and comments. Next is a live connection to ACC issues through Autodesk Platform Services, so a
  model's issues sit beside its own checks. *Planned, once Autodesk Platform Services access is in place.*
- **An open workflow library**, where users share and improve each other's workflows. *Planned.*
- **More of the time board measured**, tool by tool.

## About this repository

This repository is a showcase. The Codex source code is private.

Codex is designed and built by Kobus Marais, computational design. For a demo, open an issue on this repository.

Copyright © 2026 Kobus Marais. All rights reserved. No licence is granted to use, copy or modify any part of Codex.
Revit and Autodesk are trademarks of Autodesk, Inc.
