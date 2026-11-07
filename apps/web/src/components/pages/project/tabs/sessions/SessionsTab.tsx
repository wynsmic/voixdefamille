import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Box, Chip, Divider, List, ListItemButton, ListItemText, Typography } from '@mui/material';
import { AppDispatch } from '../../../../../app/store';
import { fetchSession } from '../../../../../features/sessions/ProjectSessionsThunk';
import { StatusEnum } from '../../../../../features/projects/projects-list/ProjectListTypes';
import { Session } from '../../../../../types/session';
import { LoaderComponent } from '../../../../common/laoding';
import { ErrorComponent } from '../../../../common/error';

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' });

export const SessionsTab: React.FC<{ sessions: Session[]; status: StatusEnum }> = ({
  sessions,
  status,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = sessions.find((s) => s.id === selectedId) ?? sessions[0];

  if (status === StatusEnum.LOADING) return <LoaderComponent />;
  if (status === StatusEnum.FAILED) return <ErrorComponent />;
  if (sessions.length === 0) {
    return (
      <Typography sx={{ mt: 3 }} color="text.secondary">
        Aucun entretien planifié pour le moment.
      </Typography>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2, mt: 2 }}>
      <List sx={{ minWidth: 240, borderRight: { md: '1px solid #ccc' } }}>
        {sessions.map((s) => (
          <ListItemButton
            key={s.id}
            selected={s.id === selected?.id}
            onClick={() => setSelectedId(s.id)}
          >
            <ListItemText
              primary={`Entretien ${s.sequence}${s.theme ? ` — ${s.theme}` : ''}`}
              secondary={formatDate(s.scheduledAt)}
            />
          </ListItemButton>
        ))}
      </List>
      {selected && <SessionDetails session={selected} />}
    </Box>
  );
};

const SessionDetails: React.FC<{ session: Session }> = ({ session }) => {
  const dispatch: AppDispatch = useDispatch();
  const needsDetail = session.transcriptStatus !== null && session.transcript === undefined;

  useEffect(() => {
    if (needsDetail) dispatch(fetchSession(session.id));
  }, [needsDetail, session.id, dispatch]);

  return (
    <Box sx={{ flex: 1 }}>
      <Typography variant="h6">
        Entretien {session.sequence} <Chip size="small" label={session.status} />
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {formatDate(session.scheduledAt)}
        {session.interviewer &&
          ` · avec ${session.interviewer.firstname} ${session.interviewer.lastname}`}
      </Typography>
      {session.chapter && (
        <Typography variant="body2" sx={{ mt: 1 }}>
          Chapitre : {session.chapter.title} ({session.chapter.status})
        </Typography>
      )}
      <Divider sx={{ my: 2 }} />
      {session.transcript?.segments.length ? (
        session.transcript.segments.map((seg, i) => (
          <Typography key={i} variant="body2" sx={{ mb: 1 }}>
            <strong>{seg.speaker === 'STORYTELLER' ? 'Conteur' : 'Proche'} :</strong> {seg.text}
          </Typography>
        ))
      ) : (
        <Typography variant="body2" color="text.secondary">
          Pas encore de transcription.
        </Typography>
      )}
    </Box>
  );
};
