export interface PortfolioImage {
  src: string; // e.g. "/pictures/portfolio_assets/my-figure.png"
  caption?: string;
}

export interface Portfolio {
  title: string;
  description: string; // Abstract, shown only inside the project window
  learnings?: string[]; // Bullet points shown under "Learnings" in the project window
  gallery?: PortfolioImage[]; // Extra pictures shown in the left column of the project window
  technologies?: string[];
  imageUrl?: string; // Thumbnail on the home page (also the first picture in the window). An .mp4 / .webm plays as a looping video
  imagePoster?: string; // Optional still shown while an imageUrl video loads
  reportUrl?: string;
  paperUrl?: string;
  codeUrl?: string;
  projectUrl?: string; // Optional URL for the project, if you want to link to a specific project page
}

export const portfolioData: Portfolio[] = [
  {
    title:
      "Neural Koopman Operators for Shape Control of Deformable Linear Objects",
    description: `
      Shape control of deformable linear objects, such as ropes and cables, remains challenging due to their high
degrees of freedom, nonlinear continuum dynamics, and severe
underactuation. We address this with a deep Koopman
model in which an encoder embeds the rope configuration
into a latent space where dynamics advance under a learned
linear operator and input matrix, and a decoder returns node
positions.Control of the rope is achieved using
a finite-horizon quadratic program that computes the optimal
inputs to reach the target shape.  
    `,
    learnings: [
      "I learned training and implementing NeuralKoopman Operators for control tasks.",
      "This led to my first paper submission to IEEE ICRA 2027",
    ],
    technologies: ["PyElastica", "Pytorch", "Casadi"],
    imageUrl: "/pictures/portfolio_assets/lqr_run_CILU_grid.gif",
  },
  {
    title:
      "Obstacle Avoidance for Human-Centric Environments Using a Modified Motion Planners",
    description: `
      Serial manipulators are essential for automating tasks and working alongside humans in the fields of automotive, pharmaceutical, retail, and research. 
      However, there is a significant challenge to ensuring both human safety and efficient operation. As part of my undergraduate thesis, I tackled this 
      challenge by introducing an improved approach that combines the Modified Artificial Potential Field (APF) method with a Probabilistic Road Maps (PRM) planner, utilizing an optimization-based 
      pose estimation model approach to represent human obstacles using RGB and depth information. 
    `,
    learnings: [
      "I learned how to inculcate APF methods into OMPL planners to improve accuracy, and developing custom pipelines for DepthSense to estimate human poses.",
      "This led to my first publication in the Journal of Intelligent & Robotic Systems",
    ],
    gallery: [
      {
        src: "/pictures/portfolio_assets/algorithm.png",
        caption:
          "Modelling the human as an obstacle: MoveNet key points and the depth point cloud are fitted with cylinders and spheres by an SLSQP optimiser.",
      },
    ],
    technologies: ["ROS2", "OMPL"],
    imageUrl: "/pictures/portfolio_assets/Complete_Algorithm.mp4",
    imagePoster: "/pictures/portfolio_assets/Complete_Algorithm.jpg",
    reportUrl:
      "https://drive.google.com/file/d/1146FDBrEYEsB9c8-XE_WzVTE6SElalOB/view",
    paperUrl: "https://doi.org/10.1007/s10846-025-02311-7",
  },
  {
    title: "Sampling based algorithms for Surgical Tasks with RCM constraint",
    description: `
      The Remote Center of Motion (RCM) constraint is a common requirement in surgical robotics.
      This project focuses on sampling-based algorithms, namely, RRT, RRT*, and BiRRT, to generate motion plans that respect this constraint.
      Work done as part of the Motion Planning course.
    `,
    learnings: [
      "I learned how to implement high dimensional planners, RRT, RRT*, and BiRRT",
      "It was also my first attempt at using such planners along with RCM constraints in a physics simulator",
    ],
    gallery: [],
    technologies: ["Python", "PyBullet"],
    codeUrl: "https://github.com/akhilb-2002/rrtstar-kuka-iiwa7/tree/master",
    imageUrl: "/pictures/portfolio_assets/RCM_gif.gif",
    reportUrl:
      "https://github.com/akhilb-2002/rrtstar-kuka-iiwa7/blob/master/Final_Project_Report.pdf",
  },
  {
    title:
      "Optimized Path Following in Truck Platoons Using Non-Linear Model Predictive Control with Geo-spatial Data",
    description: `
      The project was an attempt to build an MPC controller for a platoon of trucks to follow a predefined path read from KML file data.
      The optimization was handled by the Casadi toolbox.
      Work done as part of the Undergraduate Research course with
      <a href="https://ed.iitm.ac.in/~shankarram/">Prof. Shankar Ram CS</a> and
      <a href="https://experts.exeter.ac.uk/39003-devika-koonthalakadu-baby">Prof. K B Devika</a>.
    `,
    learnings: [
      "It was my first attempt with MPCs and I learned how to implement them from scratch.",
      "I also learned how to use IPOPT to solve non-convex functions while taking care of the constraints.",
    ],
    technologies: ["Python", "Casadi"],
    codeUrl:
      "https://github.com/akhilb-2002/Path-following-using-MPC-for-platoons-based-on-GPS-data/tree/main",
    imageUrl: "/pictures/portfolio_assets/NMPC.png",
    reportUrl:
      "https://github.com/akhilb-2002/Path-following-using-MPC-for-platoons-based-on-GPS-data/blob/main/UGRC_Akhil_Final.pdf",
  },
  {
    title: "Numerical Methods to study flows in circular pipes",
    description: `
      Solvers concerning the flow in concentric pipes using the finite volume method (FVM).
      Work done as part of the Computational Heat and Fluid Flow course.
    `,
    gallery: [],
    technologies: ["C++", "OpenFoam"],
    codeUrl:
      "https://github.com/akhilb-2002/Computational-Heat-and-Fluid-Flow/tree/main",
    imageUrl: "/pictures/portfolio_assets/PipeFlow.png",
    reportUrl:
      "https://github.com/akhilb-2002/Computational-Heat-and-Fluid-Flow/blob/main/Project/NUMERICAL%20METHODS%20TO%20STUDY%20FLOWS%20IN%20CONCENTRIC%20CIRCULAR%20PIPES.pdf",
  },
];
