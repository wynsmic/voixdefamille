import AddIcon from "@mui/icons-material/Add";
import { Button } from "@mui/material";

export const AddButton: React.FC<{
    clickHandler: React.MouseEventHandler<HTMLButtonElement>;
  }> = ({ clickHandler, ...rest }) => {
    return (
      <Button
        variant="contained"
        color="primary"
        onClick={clickHandler}
        startIcon={<AddIcon />}
      >
        Add one
      </Button>
    );
  };
  