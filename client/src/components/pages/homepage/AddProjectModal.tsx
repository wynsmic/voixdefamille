import React, { useState } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  TextField,
  DialogActions,
  Button,
} from "@mui/material";
import { AddedUserType } from "../../../features/projects/projects-list/projectListThunk";


interface AddProjectModalProps {
  open: boolean;
  onClose: () => void;
  onAddProject: (name: string, user: AddedUserType) => void;
}

const AddProjectModal: React.FC<AddProjectModalProps>  = (props: AddProjectModalProps) => {
  const { open, onClose, onAddProject } = props;
  const [newProjectName, setNewProjectName] = useState("");
  const [newProjectUser, setNewProjectUser] = useState<AddedUserType>({
    firstname: "",
    lastname: "",
    phone: "",
  });

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    setNewProjectUser((prevUser) => ({
      ...prevUser,
      [name]: value,
    }));
  };

  const handleAddProject = () => {
    onAddProject(newProjectName, newProjectUser);
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose}>
      <DialogTitle>Add New Project</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          margin="dense"
          id="projectName"
          label="Project Name"
          fullWidth
          value={newProjectName}
          onChange={(e) => setNewProjectName(e.target.value)}
        />
        <TextField
          margin="dense"
          id="firstname"
          label="First Name"
          fullWidth
          value={newProjectUser.firstname}
          onChange={handleInputChange}
          name="firstname"
        />
        <TextField
          margin="dense"
          id="lastname"
          label="Last Name"
          fullWidth
          value={newProjectUser.lastname}
          onChange={handleInputChange}
          name="lastname"
        />
        <TextField
          margin="dense"
          id="phone"
          label="Phone"
          fullWidth
          value={newProjectUser.phone}
          onChange={handleInputChange}
          name="phone"
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="secondary">
          Cancel
        </Button>
        <Button onClick={handleAddProject} color="primary">
          Add
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AddProjectModal;
