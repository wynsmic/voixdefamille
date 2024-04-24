// App.tsx
import React from "react";
import { BrowserRouter as Router, Route, Routes } from "react-router-dom";

import { useSelector } from "react-redux";
import { RootState } from "./app/store";
import LeftPanel from "./components/Layout/LeftPanel";
import HomePage from "./components/pages/Homepage";

const App: React.FC = () => {
  const user = useSelector((state: RootState) => state.user);

  return (
    <Router>
      <div className="app">
        <LeftPanel user={user} />
        <Routes>
          <Route path="/" element={<HomePage/>} />
        </Routes> 
      </div>
    </Router>
  );
};

export default App;
