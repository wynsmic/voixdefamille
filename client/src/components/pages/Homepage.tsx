// HomePage.tsx
import React from "react";
import { useSelector } from "react-redux";
import { RootState } from "../../app/store";
import { I_Project } from "../../types/project";


const HomePage: React.FC = () => {
  const projects = useSelector((state: RootState) => state.projects.projects);

  return (
    <div className="home-page">
      <h1>Projects</h1>
      <div className="project-list">
        {projects.map((project: I_Project) => (
          <div className="project-item" key={project.id}>
            <h3>{project.name}</h3>
            <p>Total Record Time: {project.total_record_time}</p>
            <p>Reviewed: {project.hasBeenReviewed ? "Yes" : "No"}</p>
            <p>Issued: {project.hasBeenIssued ? "Yes" : "No"}</p>
            <p>Sent: {project.hasBeenSent ? "Yes" : "No"}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default HomePage;
