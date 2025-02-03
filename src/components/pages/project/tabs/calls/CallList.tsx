import { List, ListItem, ListItemText, Typography } from "@mui/material";
import { Call } from "../../../../../types/call";
import { StatusEnum } from "../../../../../features/projects/projects-list/ProjectListTypes";
import { LoaderComponent } from "../../../../common/laoding";
import { ErrorComponent } from "../../../../common/error";

export const CallsList: React.FC<{
  calls: Call[];
  callsStatus: StatusEnum;
  handleClick: (id: string) => void;
}> = ({ calls, callsStatus, handleClick }) => {
  if (callsStatus === StatusEnum.LOADING) {
    return <LoaderComponent />;
  } else if (callsStatus === StatusEnum.FAILED) {
    return <ErrorComponent />;
  }

  return (
    <List>
      {calls.map((call) => (
        <ListItem key={call.id} button onClick={() => handleClick(call.id)}>
          <ListItemText
            primary={<Typography variant="h6">{call.title ?? <i>Tille</i>}</Typography>}
            secondary={
              <Typography variant="body2">
                {new Date(call.createdAt).toLocaleString()}
              </Typography>
            }
          />
        </ListItem>
      ))}
    </List>
  );
};
