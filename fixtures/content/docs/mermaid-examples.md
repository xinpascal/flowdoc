---
title: Mermaid examples
description: Examples of the diagram types supported by Pele and rendered by docs-cli.
order: 5
---

docs-cli renders fenced `mermaid` blocks with [Pele](https://github.com/obsidianmd/pele).
The website and PDF embed the generated SVG, while DOCX embeds a high-resolution PNG.

## Flowchart

```mermaid
flowchart TD
  Start([Start]) --> Read[/Read input/]
  Read --> Valid{Valid?}
  Valid -- Yes --> Parse[Parse data]
  Valid -- No --> Retry[Show error]
  Parse --> Done([Done])
  Retry --> Read
  subgraph Processing
    Parse
    Log[(Log)]
  end
  Parse -.-> Log
  classDef accent fill:#e8f0fb,stroke:#205ea6,color:#100f0f
  class Parse accent
```

## Sequence diagram

```mermaid
sequenceDiagram
  autonumber
  participant U as User
  participant S as Server
  participant D as Database
  U->>S: POST /orders
  activate S
  S->>D: INSERT order
  D-->>S: order id
  Note right of S: Build response
  S-->>U: 201 Created
  deactivate S
```

## Class diagram

```mermaid
classDiagram
  class Animal {
    +String name
    +eat() void
  }
  class Dog {
    +bark() void
  }
  class Owner {
    +String name
  }
  Animal <|-- Dog
  Animal o-- Owner : has
```

## State diagram

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Loading : fetch
  Loading --> Success : ok
  Loading --> Error : fail
  Error --> Idle : retry
  Success --> [*]
  state Loading {
    [*] --> Connecting
    Connecting --> Receiving
  }
```

## Entity relationship diagram

```mermaid
erDiagram
  CUSTOMER ||--o{ ORDER : places
  ORDER ||--|{ LINE_ITEM : contains
  CUSTOMER {
    string id
    string name
  }
  ORDER {
    int id
    date created
  }
```

## Gantt chart

```mermaid
gantt
  title Project plan
  dateFormat YYYY-MM-DD
  section Design
    Research :done, a1, 2026-01-01, 5d
    Wireframes :active, a2, after a1, 4d
  section Build
    Implementation :b1, after a2, 10d
```

## Pie chart

```mermaid
pie title Pets adopted by volunteers
  "Dogs" : 386
  "Cats" : 85
  "Rats" : 15
```

## User journey

```mermaid
journey
  title My working day
  section Go to work
    Make tea: 5: Me
    Go upstairs: 3: Me
    Do work: 1: Me, Cat
  section Go home
    Go downstairs: 5: Me
    Sit down: 5: Me
```

## Git graph

```mermaid
gitGraph
  commit id: "Initial"
  branch feature
  commit id: "Add feature"
  checkout main
  merge feature
  commit id: "Release"
```

## Mindmap

```mermaid
mindmap
  root((Documentation))
    Getting started
      Install
      Build
    Guides
      Markdown
      Mermaid
    Reference
      API
```

## Timeline

```mermaid
timeline
  title History of Social Media Platform
  2002 : LinkedIn
  2004 : Facebook : Google
  2005 : YouTube
  2006 : Twitter
```

## Quadrant chart

```mermaid
quadrantChart
  title Reach and engagement
  x-axis Low Reach --> High Reach
  y-axis Low Engagement --> High Engagement
  quadrant-1 Expand
  quadrant-2 Promote
  quadrant-3 Re-evaluate
  quadrant-4 Improve
  Campaign A: [0.3, 0.6]
  Campaign B: [0.7, 0.8]
  Campaign C: [0.2, 0.2]
```

## XY chart

```mermaid
xychart
  title "Quarterly Performance"
  x-axis [Q1, Q2, Q3, Q4]
  y-axis "Revenue ($M)" 0 --> 100
  line [25 "Launch", 45, 72, 90 "Target Hit"]
  bar [20, 35, 55, 80]
```

## Architecture diagram

```mermaid
architecture-beta
  group api(cloud)[API]
  service db(database)[Database] in api
  service server(server)[Server] in api
  service client(internet)[Client]
  client:R --> L:server
  server:R --> L:db
```

## Block diagram

```mermaid
block
  columns 2
  a["Frontend"] b["Backend"]
  c["Database"] d["Cache"]
  a --> b
  b --> c
```

## Sankey diagram

```mermaid
sankey
  Electricity grid,Industry,300
  Electricity grid,Residential,200
  Gas,Residential,120
```

## Packet diagram

```mermaid
packet
  title UDP Packet
  +16: "Source Port"
  +16: "Destination Port"
  32-47: "Length"
  48-63: "Checksum"
  64-95: "Data (variable length)"
```

## Kanban board

```mermaid
kanban
  todo[Todo]
    task1[Write documentation]@{ ticket: DOC-101, assigned: 'alice', priority: 'High' }
    task2[Review examples]@{ priority: 'Low' }
  done[Done]
    task3[Initial setup]
```

## Radar chart

```mermaid
radar-beta
  title Grades
  axis m["Math"], s["Science"], e["English"]
  axis h["History"], g["Geography"], a["Art"]
  curve a["Alice"]{85, 90, 80, 70, 75, 90}
  curve b["Bob"]{70, 75, 85, 80, 90, 85}
  max 100
  min 0
```

## Treemap

```mermaid
treemap-beta
"Category A"
    "Item A1": 10
    "Item A2": 20
"Category B"
    "Item B1": 15
    "Item B2": 25
```

## C4 diagram

```mermaid
C4Context
  title System Context diagram for Internet Banking System
  Person(customerA, "Banking Customer A", "A customer of the bank.")
  System(bankingSystem, "Internet Banking System", "Allows customers to view information.")
  Rel(customerA, bankingSystem, "Uses")
```

## Requirement diagram

```mermaid
requirementDiagram
  requirement test_req {
    id: 1
    text: the test text.
    risk: high
    verifymethod: test
  }
  element test_entity {
    type: simulation
  }
  test_entity - satisfies -> test_req
```

## Info diagram

```mermaid
info
```

## Railroad diagram

```mermaid
railroad-ebnf-beta
expression = term ( ( "+" | "-" ) term )* ;
term = "number" ;
```

## Swimlane diagram

```mermaid
swimlane-beta LR
  subgraph Customer
    Browse[Browse catalogue]
    Pay[Pay order]
  end
  subgraph Warehouse
    Pack[Pack order]
    Ship[Ship order]
  end
  Browse --> Pack
  Pack --> Pay
  Pay --> Ship
```

## Tree view

```mermaid
treeView-beta
  "packages"
    "mermaid"
      "src"
    "parser"
```

## Venn diagram

```mermaid
venn-beta
  title Team overlap
  set Frontend
  set Backend
  union Frontend,Backend["APIs"]
```

## Cynefin diagram

```mermaid
cynefin-beta
  title Cynefin Framework
  complex
  complicated
  clear
  chaotic
```

## Wardley map

```mermaid
wardley-beta
  title Inertia
  component Legacy System [0.45, 0.40] (inertia)
  component New Platform [0.65, 0.45]
  Legacy System -> New Platform
```

## Event modeling

```mermaid
eventmodeling
  tf 01 ui CartUI
  tf 02 cmd AddItem
  tf 03 evt ItemAdded
```

## Use case diagram

```mermaid
usecase-beta
  actor User
  Login
  User -- "include account details" --> Login
```

## Ishikawa diagram

```mermaid
ishikawa-beta
  Blurry Photo
  Process
    Out of focus
    Shutter speed too slow
  User
    Shaky hands
  Equipment
    LENS
      Damaged lens
```

## Agent flow

```mermaid
agentflow-beta TB
  a["A"] --> b["B"]
```
