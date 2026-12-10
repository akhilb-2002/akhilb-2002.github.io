export interface Publication {
  year: string;
  conference: string;
  title: string;
  authors: string;
  paperUrl?: string;
  codeUrl?: string;
  bibtex?: string;
  tldr?: string;
  imageUrl?: string;
  award?: string;
}

export const publicationData: Publication[] = [
  {
    year: "(Under Review)",
    conference: "IEEE International Conference on Robotics and Automation 2027",
    title: "Neural Koopman Operators for Shape Control of Deformable Linear Objects",
    authors: "**Akhil Bandamidapalli**, Niravkumar Patel",
    // paperUrl: "https://doi.org/10.1007/s10846-025-02311-7"
  },
  {
    year: "2026",
    conference: "Journal of Intelligent & Robotic Systems",
    title: "Obstacle Avoidance for Human-Centric Environments Using a Modified Artificial Potential Field - Probabilistic Roadmaps Based Planner",
    authors: "Sai Teja Narendula, **Akhil Bandamidapalli**, Gokula Vishnu Kirti Damodaran & Prabhu Rajagopal ",
    paperUrl: "https://doi.org/10.1007/s10846-025-02311-7"
  },
];
