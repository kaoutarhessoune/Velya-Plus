import { Avatar, Box, Typography, useTheme } from '@mui/material';

const UserAvatar = ({ user, size = 120 }) => {
  const theme = useTheme();
  
  const initials = user?.lname && user?.fname ? 
    `${user.lname.charAt(0)}${user.fname.charAt(0)}` : '?';
  const displayName = user?.lname && user?.fname ? 
    `${user.lname} ${user.fname}` : 'Utilisateur inconnu';
  const joinDate = user?.createdAt ? 
    new Date(user.createdAt).toLocaleDateString() : 'Date inconnue';

  return (
    <Box sx={{ 
      display: 'flex', 
      flexDirection: 'column', 
      alignItems: 'center', 
      mb: 4 
    }}>
      <Avatar
        sx={{ 
          width: size, 
          height: size, 
          fontSize: size * 0.4,
          bgcolor: theme.palette.mode === 'dark' ? '#64FF07' : theme.palette.primary.main,
          color: theme.palette.mode === 'dark' ? theme.palette.getContrastText('#64FF07') : '#fff',
          mb: 2,
          border: theme.palette.mode === 'dark' ? 
            '2px solid rgba(100, 255, 7, 0.5)' : 
            '2px solid ' + theme.palette.primary.dark
        }}
      >
        {initials}
      </Avatar>
      <Typography 
        variant="h5" 
        sx={{ 
          color: theme.palette.text.primary,
          textAlign: 'center'
        }}
      >
        {displayName}
      </Typography>
      <Typography 
        variant="body2" 
        sx={{ 
          color: theme.palette.mode === 'dark' ? 
            'rgba(255, 255, 255, 0.7)' : 
            theme.palette.text.secondary
        }}
      >
        Membre depuis {joinDate}
      </Typography>
    </Box>
  );
};

export default UserAvatar;