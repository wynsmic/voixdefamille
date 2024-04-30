import {
  Box,
  List,
  ListItem,
  ListItemText,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { Call } from "../../../types/call";
import { StatusEnum } from "../../../features/projects/projects-list/ProjectListTypes";

export const CallsList: React.FC<{
  calls: Call[];
  callsStatus: StatusEnum;
  handleClick: (id: string) => void;
}> = ({ calls , callsStatus, handleClick}) => {

  if(callsStatus===StatusEnum.LOADING){
    return 'Loading...'
  } else if(callsStatus===StatusEnum.FAILED){
    return 'Something went wrong'
  }

  return (
    <List>
      {calls.map((call) => (
        <ListItem key={call.id} button onClick={()=>handleClick(call.id)}>
          <ListItemText
            primary={call.title}
            secondary={`${call.duration} seconds`}
          />
        </ListItem>
      ))}
    </List>
  );
};

export const CallDetails: React.FC<{ call: Call }> = ({ call }) => {
  const [selectedTab, setSelectedTab] = useState<"overview" | "transcript">(
    "overview"
  );

  const handleTabChange = (
    event: React.SyntheticEvent,
    newValue: "overview" | "transcript"
  ) => {
    setSelectedTab(newValue);
  };
  return (
    <Box>
      <Tabs value={selectedTab} onChange={handleTabChange}>
        <Tab label="Overview" value="overview" />
        <Tab label="Transcript" value="transcript" />
      </Tabs>
      {selectedTab === "overview" && (
        <Typography variant="body1">{call.summary}</Typography>
      )}
      {selectedTab === "transcript" && (
        <Typography variant="body1">{call.rawTranscription}</Typography>
      )}
    </Box>
  );
};
