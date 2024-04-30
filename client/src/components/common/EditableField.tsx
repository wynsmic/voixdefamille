import { useState } from "react";
import {
  Box,
  IconButton,
  TextField,
  Typography,
  SxProps,
  createTheme,
} from "@mui/material";
import MoreVert from "@mui/icons-material/MoreVert";

interface EditableFieldProps {
  label: string;
  value: string;
  onChange: (newValue: string) => void;
  sx?: SxProps;
}

export const EditableField: React.FC<EditableFieldProps> = ({
  label,
  value,
  onChange,
  ...settings
}) => {
  const [editMode, setEditMode] = useState<boolean>(false);
  const [inputValue, setInputValue] = useState<string>(value);

  const handleEditClick = () => {
    setEditMode(true);
  };

  const handleSaveClick = () => {
    onChange(inputValue);
    setEditMode(false);
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(event.target.value);
  };
  console.log('inputValue');
  console.log(inputValue);
  

  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "space-between",
        flexDirection: "row",
        mt: 1,
        ...settings,
      }}
    >
      <Box>
        <Typography variant="subtitle1">{label}</Typography>
      </Box>
      <Box sx={{ display: "flex", alignItems: "center" }}>
        {editMode ? (
          <TextField
            value={inputValue}
            onChange={handleInputChange}
            fullWidth
            autoFocus
            onBlur={handleSaveClick}
            InputProps={{
              disableUnderline: true,
            }}
          />
        ) : (
          <Typography onClick={handleEditClick}>{value}</Typography>
        )}
        <IconButton
          aria-label="edit field"
          onClick={handleEditClick}
          sx={{ ml: 1, color: "lightgrey" }}
        >
          <MoreVert />
        </IconButton>
      </Box>
    </Box>
  );
};
