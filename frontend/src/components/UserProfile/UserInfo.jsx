import { Box, Typography, Divider, Chip, useTheme } from '@mui/material';
import EmailIcon from '@mui/icons-material/Email';
import VerifiedIcon from '@mui/icons-material/Verified';
import PendingIcon from '@mui/icons-material/Pending';

const UserInfo = ({ user }) => {
  const theme = useTheme();

  if (!user) {
    return (
      <Box sx={{ mb: 4 }}>
        <Typography color="error">Aucune information utilisateur disponible</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ mb: 4 }}>
      <Typography 
        variant="h6" 
        gutterBottom
        sx={{ color: theme.palette.text.primary }}
        className='font-bold bg-transparent dark:bg-transparent'
      >
        Informations personnelles
      </Typography>
      <Divider 
        sx={{ 
          mb: 2,
          borderColor: theme.palette.mode === 'dark' ? 
            'rgba(255, 255, 255, 0.12)' : 
            'rgba(0, 0, 0, 0.12)'
        }} 
      />
      
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
        <EmailIcon 
          sx={{ 
            mr: 1,
            color: theme.palette.mode === 'dark' ? '#64FF07' : theme.palette.primary.main
          }} 
        />
        <Typography variant="body1" sx={{ color: theme.palette.text.primary }}>
          {user.email || 'Non spécifié'}
        </Typography>
      </Box>
      
      <Chip
        icon={user.isVerified ? <VerifiedIcon /> : <PendingIcon />}
        label={user.isVerified ? 'Email vérifié' : 'Email non vérifié'}
        color={user.isVerified ? 'success' : 'warning'}
        sx={{ 
          mt: 1,
          backgroundColor: theme.palette.mode === 'dark' && !user.isVerified ? 
            'rgba(255, 193, 7, 0.16)' : undefined,
          color: theme.palette.mode === 'dark' ? 
            (user.isVerified ? '#64FF07' : theme.palette.warning.light) : 
            undefined
        }}
      />
    </Box>
  );
};

export default UserInfo;