/** Modèle de données. Il servira de base aux tables et aux routes du futur backend. */

export type Person = {
  id: string;
  name: string;
  role: string;
  responsibilities: string;
  scope: string[];
  /** Part de Build en %, le reste est du Run. */
  build: number;
  aspirations: string;
  plan: { id: string; text: string; done: boolean }[];
  /** Image réduite, encodée en data URI. */
  photo?: string;
  /** Sujets à aborder lors du prochain échange. */
  topics: { id: string; text: string; done: boolean }[];
  /** Jours sans échange avant un rappel, 0 pour aucun rappel. */
  touchpointDays: number;
  /** Repos à poser par an, 0 si la personne n'est pas concernée. */
  restDays: number;
  /** Congés payés par an. */
  leaveDays: number;
};

export type Priority = "high" | "normal" | "low";
export type Repeat = "none" | "daily" | "weekly" | "monthly";

export type Task = {
  id: string;
  title: string;
  notes: string;
  priority: Priority;
  category: string;
  due: string;
  status: "todo" | "waiting" | "done";
  repeat: Repeat;
  subtasks: { id: string; text: string; done: boolean }[];
  personId: string;
  objectiveId: string;
  doneOn: string;
  /** Étiquettes libres, sans le @. */
  tags: string[];
};

/** request : on me l'a demandé. promise : je l'ai promis. decision : à trancher. */
export type CommitmentKind = "request" | "promise" | "decision";

export type Commitment = {
  id: string;
  kind: CommitmentKind;
  title: string;
  personId: string;
  /** Interlocuteur hors équipe. */
  contact: string;
  due: string;
  done: boolean;
  log: { date: string; text: string }[];
};

export type Objective = {
  id: string;
  title: string;
  indicator: string;
  /** Vide = objectif collectif. */
  personIds: string[];
  due: string;
  progress: number;
  updates: { date: string; progress: number; text: string }[];
};

export type Skill = { id: string; name: string; group: string; needed: number };

/** Une évaluation posée par le manager. La plus récente fait foi. */
export type Rating = { id: string; personId: string; skillId: string; level: number; date: string };

export type Training = {
  id: string;
  title: string;
  kind: "course" | "certification";
  personId: string;
  status: "wished" | "planned" | "done";
  date: string;
  expires: string;
  cost: number;
};

export type Area = {
  id: string;
  name: string;
  kind: "build" | "run";
  leadId: string;
  backupId: string;
  otherIds: string[];
};

export type Note = {
  id: string;
  text: string;
  category: string;
  date: string;
  personId: string;
  objectiveId: string;
  taskId: string;
};

/** Absence : dates et nature seulement, jamais le motif. */
export type Leave = { id: string; personId: string; kind: "rest" | "leave" | "other"; startOn: string; endOn: string; half: boolean };

export type Data = {
  people: Person[];
  tasks: Task[];
  commitments: Commitment[];
  objectives: Objective[];
  skills: Skill[];
  ratings: Rating[];
  trainings: Training[];
  areas: Area[];
  notes: Note[];
  leaves: Leave[];
  settings: { theme: "light" | "dark" | "system"; budget: boolean; budgetTotal: number; lastReview: string; restSince: string };
};

export type Collection = Exclude<keyof Data, "settings">;

export const COLLECTIONS: Collection[] = ["people", "tasks", "commitments", "objectives", "skills", "ratings", "trainings", "areas", "notes", "leaves"];

export const PRIORITY: Record<Priority, string> = { high: "Haute", normal: "Normale", low: "Basse" };
export const REPEAT: Record<Repeat, string> = {
  none: "Jamais",
  daily: "Chaque jour",
  weekly: "Chaque semaine",
  monthly: "Chaque mois",
};
export const TASK_CATEGORIES = ["Équipe", "Run", "Build", "Sécurité", "Administratif", "Personnel"];
export const NOTE_CATEGORIES = ["Échange", "Équipe", "Technique", "Idée", "Personnel"];
export const COMMITMENT: Record<CommitmentKind, string> = {
  request: "On m’a demandé",
  promise: "J’ai promis",
  decision: "Décision en attente",
};
export const LEAVE: Record<Leave["kind"], string> = { rest: "Repos", leave: "Congés", other: "Autre absence" };
export const LEVELS = ["Non évalué", "Découverte", "Accompagné", "Autonome", "Référent", "Expert"];
export const TRAINING_STATUS = { wished: "Souhaitée", planned: "Planifiée", done: "Réalisée" } as const;
