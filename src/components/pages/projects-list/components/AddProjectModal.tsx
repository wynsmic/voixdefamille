import "react-phone-number-input/style.css";
import PhoneInput, { isValidPhoneNumber } from "react-phone-number-input";
import React, { useState } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  Divider,
  FormHelperText,
} from "@mui/material";
import { AddedUserType } from "../../../../features/projects/projects-list/projectListThunk";
import "react-phone-number-input/style.css";
import { styled } from "@mui/material/styles";

const StyledDialog = styled(Dialog)(({ theme }) => ({
  "& .MuiPaper-root": {
    borderRadius: "20px",
    padding: theme.spacing(2),
    background: "rgba(255, 255, 255, 0.9)",
    backdropFilter: "blur(10px)",
    boxShadow: "0 10px 25px rgba(0,0,0,0.1)",
  },
}));

const StyledPhoneInput = styled(PhoneInput)(({ theme }) => ({
  "& input": {
    width: "100%",
    padding: "18.5px 14px",
    borderRadius: 12,
    border: `1px solid ${theme.palette.divider}`,
    backgroundColor: theme.palette.background.paper,
    fontSize: "16px",
    transition: "border-color 0.2s",
    "&:focus": {
      borderColor: theme.palette.primary.main,
      boxShadow: `0 0 0 2px ${theme.palette.primary.main}22`,
      outline: "none",
    },
  },
  "& .PhoneInputCountry": {
    marginRight: "8px",
  },
}));

const InputWrapper = styled("input")(({ theme }) => ({
  width: "100%",
  padding: "18px 16px",
  fontSize: "16px",
  border: "1px solid rgba(0,0,0,0.1)",
  borderRadius: "14px",
  backgroundColor: "rgba(255,255,255,0.7)",
  fontFamily: `'Inter', sans-serif`,
  color: theme.palette.text.primary,
  outline: "none",
  transition: "border-color 0.2s ease, background-color 0.3s ease",

  "&::placeholder": {
    color: "rgba(0,0,0,0.4)",
    fontWeight: 400,
  },

  "&:focus": {
    borderColor: theme.palette.primary.main,
    backgroundColor: "rgba(255,255,255,0.5)",
  },
}));

interface AddProjectModalProps {
  open: boolean;
  onClose: () => void;
  onAddProject: (name: string, user: AddedUserType) => void;
}

const AddProjectModal: React.FC<AddProjectModalProps> = (
  props: AddProjectModalProps
) => {
  const { open, onClose, onAddProject } = props;
  const [newProjectName, setNewProjectName] = useState("");
  const [newProjectUser, setNewProjectUser] = useState<AddedUserType>({
    firstname: "",
    lastname: "",
    phone: "",
  });
  const [phoneError, setPhoneError] = useState(false);

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    // Phone validation (assuming 'phone' is the name)
    if (name === "phone") {
      const valid = isValidPhoneNumber(value, "FR"); // or 'US', 'GB', etc.
      setPhoneError(!valid);
    }
    setNewProjectUser((prevUser) => ({
      ...prevUser,
      [name]: value,
    }));
  };

  const handlePhoneChange = (phone?: string) => {
    setNewProjectUser((prev) => ({
      ...prev,
      phone: phone || "", // fallback if phone is undefined
    }));
  };

  const handleAddProject = () => {
    onAddProject(newProjectName, newProjectUser);
    onClose();
  };

  return (
    <StyledDialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>
        <Typography variant="h5" fontWeight="bold">
          ✨ Create New Biography
        </Typography>
      </DialogTitle>

      <DialogContent
        sx={{
          p: 3,
          overflow: "visible",
        }}
      >
        <Box
          display="flex"
          flexDirection="column"
          gap={3}
          sx={{
            width: "100%",
            maxWidth: 480, // adjust as needed
            mx: "auto",
          }}
        >
          <Box>
            <InputWrapper
              placeholder="Biography title"
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
            />
          </Box>

          <Divider sx={{ my: 1 }} />

          <Box>
            <Typography variant="subtitle1" fontWeight="medium" sx={{ mb: 1 }}>
              👤 Who’s being interviewed
            </Typography>

            <Box display="flex" flexDirection="column" gap={2}>
              <InputWrapper
                placeholder="First Name"
                value={newProjectUser.firstname}
                onChange={(e) => handleInputChange(e)}
                name="firstname"
              />
              <InputWrapper
                placeholder="Last Name"
                value={newProjectUser.lastname}
                onChange={(e) => handleInputChange(e)}
                name="lastname"
              />
              <Box>
                <StyledPhoneInput
                  international
                  defaultCountry="FR"
                  countries={["FR", "BE", "CH", "US", "GB"]}
                  value={newProjectUser.phone}
                  onChange={handlePhoneChange}
                />
                {phoneError && (
                  <FormHelperText error sx={{ ml: 1, mt: 1 }}>
                    Invalid phone number
                  </FormHelperText>
                )}
              </Box>
            </Box>
          </Box>
        </Box>
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} color="secondary">
          Cancel
        </Button>
        <Button onClick={handleAddProject} variant="contained" color="primary">
          Save Biography
        </Button>
      </DialogActions>
    </StyledDialog>
  );
};

export default AddProjectModal;

