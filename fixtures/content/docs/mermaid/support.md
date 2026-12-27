---
title: Mermaid support
description: Examples of the diagram types supported by Pele and rendered by flowdoc.
order: 6
---

flowdoc renders fenced `mermaid` blocks with [`@flowdoc/pele`](https://github.com/xinpascal/pele), a published fork of Pele, so the same diagram source works across the website, PDF, and DOCX.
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
    commit id: "ZERO"
    branch develop
    branch release
    commit id:"A"
    checkout main
    commit id:"ONE"
    checkout develop
    commit id:"B"
    checkout main
    merge develop id:"MERGE"
    commit id:"TWO"
    checkout release
    cherry-pick id:"MERGE" parent:"B"
    commit id:"THREE"
    checkout develop
    commit id:"C"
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
---
config:
  kanban:
    ticketBaseUrl: 'https://mermaidchart.atlassian.net/browse/#TICKET#'
---
kanban
  Todo
    [Create Documentation]
    docs[Create Blog about the new diagram]
  [In progress]
    id6[Create renderer so that it works in all cases. We also add some extra text here for testing purposes. And some more just for the extra flare.]
  id9[Ready for deploy]
    id8[Design grammar]@{ assigned: 'knsv' }
  id10[Ready for test]
    id4[Create parsing tests]@{ ticket: MC-2038, assigned: 'K.Sveidqvist', priority: 'High' }
    id66[last item]@{ priority: 'Very Low', assigned: 'knsv' }
  id11[Done]
    id5[define getData]
    id2[Title of diagram is more than 100 chars when user duplicates diagram with 100 char]@{ ticket: MC-2036, priority: 'Very High'}
    id3[Update DB function]@{ ticket: MC-2037, assigned: knsv, priority: 'High' }

  id12[Can't reproduce]
    id3[Weird flickering in Firefox]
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
C4Component
title Component diagram for Internet Banking System - API Application

Container(spa, "Single Page Application", "javascript and angular", "Provides all the internet banking functionality to customers via their web browser.")
Container(ma, "Mobile App", "Xamarin", "Provides a limited subset to the internet banking functionality to customers via their mobile device.")
ContainerDb(db, "Database", "Relational Database Schema", "Stores user registration information, hashed authentication credentials, access logs, etc.")
System_Ext(mbs, "Mainframe Banking System", "Stores all of the core banking information about customers, accounts, transactions, etc.")

Container_Boundary(api, "API Application") {
    Component(sign, "Sign In Controller", "MVC Rest Controller", "Allows users to sign in to the internet banking system")
    Component(accounts, "Accounts Summary Controller", "MVC Rest Controller", "Provides customers with a summary of their bank accounts")
    Component(security, "Security Component", "Spring Bean", "Provides functionality related to singing in, changing passwords, etc.")
    Component(mbsfacade, "Mainframe Banking System Facade", "Spring Bean", "A facade onto the mainframe banking system.")

    Rel(sign, security, "Uses")
    Rel(accounts, mbsfacade, "Uses")
    Rel(security, db, "Read & write to", "JDBC")
    Rel(mbsfacade, mbs, "Uses", "XML/HTTPS")
}

Rel_Back(spa, sign, "Uses", "JSON/HTTPS")
Rel(spa, accounts, "Uses", "JSON/HTTPS")

Rel(ma, sign, "Uses", "JSON/HTTPS")
Rel(ma, accounts, "Uses", "JSON/HTTPS")

UpdateRelStyle(spa, sign, $offsetY="-40")
UpdateRelStyle(spa, accounts, $offsetX="40", $offsetY="40")

UpdateRelStyle(ma, sign, $offsetX="-90", $offsetY="40")
UpdateRelStyle(ma, accounts, $offsetY="-40")

UpdateRelStyle(sign, security, $offsetX="-160", $offsetY="10")
UpdateRelStyle(accounts, mbsfacade, $offsetX="140", $offsetY="10")
UpdateRelStyle(security, db, $offsetY="-40")
UpdateRelStyle(mbsfacade, mbs, $offsetY="-40")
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
---
config:
  treeView:
    showIcons: true
    defaultIconPack: material-icon-theme
    filenameIcons:
      Dockerfile: docker
    extensionIcons:
      .ts: typescript
      .tsx: react-ts
      .txt: none
---
treeView-beta
    src/
        App.tsx
        utils.ts
    Dockerfile
    notes.txt
    README.md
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
title Tea Shop Value Chain

anchor Business [0.95, 0.63]
component Cup of Tea [0.79, 0.61]
component Tea [0.63, 0.81]
component Hot Water [0.52, 0.80]
component Kettle [0.43, 0.35]
component Power [0.10, 0.70]

Business -> Cup of Tea
Cup of Tea -> Tea
Cup of Tea -> Hot Water
Hot Water -> Kettle
Kettle -> Power

evolve Kettle 0.62
evolve Power 0.89

note "Standardizing power allows Kettles to evolve faster" [0.30, 0.49]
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
