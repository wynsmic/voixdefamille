// LeftPanel.tsx
import React from "react";

interface LeftPanelProps {user:{
    id: string;
    firstname: string;
    lastname: string;
    phone: string;
    email: string;
  }}

const LeftPanel: React.FC<LeftPanelProps> = ( {user} ) => {
  return (
    <div className="left-panel">
      <div className="user-profile">
        <h3>Welcome, {user.firstname}!</h3>
        <p>Logged in as: {user.email}</p>
      </div>
      {/* Other components or menu items can be added here */}
    </div>
  );
};

export default LeftPanel;
