import { useEffect, useState } from 'react';
import {
  Box,
  Paper,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  Avatar,
  Typography,
  Divider,
  Fab,
  Modal,
  TextField,
  Button,
  IconButton,
  Stack,
  Chip,
  CircularProgress,
} from '@mui/material';
import {
  Email as EmailIcon,
  Edit as EditIcon,
  Close as CloseIcon,
  Send as SendIcon,
  AutoAwesome as AIIcon,
} from '@mui/icons-material';
import { listEmails, createEmail } from '../api/index.js';

// Emails state loaded from backend

export default function Home() {
  const [emails, setEmails] = useState([]);
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiType, setAiType] = useState('');
  const [composeData, setComposeData] = useState({
    to: '',
    cc: '',
    bcc: '',
    subject: '',
    body: '',
  });

  const handleComposeChange = (field, value) => {
    setComposeData(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  useEffect(() => {
    (async () => {
      try {
        const data = await listEmails();
        setEmails(data);
        setSelectedEmail(data[0] || null);
      } catch (e) {
        console.error('Failed to load emails', e);
      }
    })();
  }, []);

  const handleComposeSend = async () => {
    try {
      const created = await createEmail({
        to: composeData.to,
        cc: composeData.cc,
        bcc: composeData.bcc,
        subject: composeData.subject,
        body: composeData.body,
      });
      setEmails(prev => [created, ...prev]);
      setSelectedEmail(created);
    } catch (e) {
      console.error('Failed to save email', e);
    } finally {
      setComposeOpen(false);
      setComposeData({ to: '', cc: '', bcc: '', subject: '', body: '' });
    }
  };

  const handleComposeClose = () => {
    setComposeOpen(false);
    setComposeData({
      to: '',
      cc: '',
      bcc: '',
      subject: '',
      body: '',
    });
    setAiType('');
  };

  const handleAiGenerate = async () => {
    if (!aiPrompt.trim()) return;
    setAiLoading(true);
    
    // Prefer streaming via SSE; fallback to non-streaming POST
    try {
      const backendBase = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001';
      const url = `${backendBase}/ai/stream?prompt=${encodeURIComponent(aiPrompt)}`;

      // Open SSE connection
      const eventSource = new EventSource(url);

      eventSource.addEventListener('type', (e) => {
        try {
          const { type } = JSON.parse(e.data);
          setAiType(type);
        } catch {}
      });

      eventSource.addEventListener('subject', (e) => {
        try {
          const { value } = JSON.parse(e.data);
          setComposeData(prev => ({ ...prev, subject: value }));
        } catch {}
      });

      eventSource.addEventListener('body', (e) => {
        try {
          const { value } = JSON.parse(e.data);
          setComposeData(prev => ({ ...prev, body: value }));
        } catch {}
      });

      eventSource.addEventListener('done', (e) => {
        eventSource.close();
        setAiLoading(false);
        setAiModalOpen(false);
        setAiPrompt('');
      });

      eventSource.addEventListener('error', async () => {
        // Close SSE and fallback to non-streaming request
        try { eventSource.close(); } catch {}
        const res = await fetch(`${backendBase}/ai/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: aiPrompt }),
        });
        const data = await res.json();
        setAiType(data.type || '');
        setComposeData(prev => ({ ...prev, subject: data.subject || '', body: data.body || '' }));
        setAiLoading(false);
        setAiModalOpen(false);
        setAiPrompt('');
      });
    } catch (error) {
      console.error('AI generation failed:', error);
      setAiLoading(false);
    }
  };

  const handleAiModalClose = () => {
    setAiModalOpen(false);
    setAiPrompt('');
    setAiLoading(false);
  };

  return (
    <Box 
      sx={{ 
        display: 'flex', 
        height: '100vh',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        backgroundAttachment: 'fixed',
        padding: 2,
        gap: 2,
      }}
      className="fade-in"
    >
      {/* Email Sidebar */}
      <Paper
        elevation={6}
        sx={{
          width: 380,
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 3,
          overflow: 'hidden',
          backdropFilter: 'blur(20px)',
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          border: '1px solid rgba(255, 255, 255, 0.2)',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
        }}
        className="slide-in-left"
      >
        <Box 
          sx={{ 
            p: 3, 
            background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%)',
            borderBottom: '1px solid rgba(102, 126, 234, 0.1)',
          }}
        >
          <Typography 
            variant="h5" 
            sx={{ 
              fontWeight: 700,
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              display: 'flex',
              alignItems: 'center',
              gap: 1,
            }}
          >
            <EmailIcon sx={{ color: '#667eea' }} />
            Inbox
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {emails.length} email{emails.length !== 1 ? 's' : ''}
          </Typography>
        </Box>
        <List sx={{ flex: 1, p: 0 }}>
          {emails.map((email, index) => (
            <Box key={email.id}>
              <ListItem
                button
                selected={selectedEmail?.id === email.id}
                onClick={() => setSelectedEmail(email)}
                sx={{
                  py: 2,
                  px: 2,
                  '&.Mui-selected': {
                    bgcolor: 'primary.50',
                    borderRight: 3,
                    borderColor: 'primary.main',
                  },
                  '&:hover': {
                    bgcolor: 'action.hover',
                  },
                }}
              >
                <ListItemAvatar>
                  <Avatar 
                    sx={{ 
                      bgcolor: 'primary.main',
                      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                      boxShadow: '0 4px 12px rgba(102, 126, 234, 0.3)',
                      width: 48,
                      height: 48,
                    }}
                  >
                    <EmailIcon sx={{ fontSize: 20 }} />
                  </Avatar>
                </ListItemAvatar>
                <ListItemText
                  primary={email.to}
                  secondary={
                    <>
                      <Typography
                        component="div"
                        variant="body2"
                        sx={{ fontWeight: 500, color: 'text.primary', mb: 0.5 }}
                      >
                        {email.subject}
                      </Typography>
                      <Typography
                        component="div"
                        variant="body2"
                        color="text.secondary"
                        sx={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                        }}
                      >
                        {email.body}
                      </Typography>
                      <Typography component="div" variant="caption" color="text.secondary">
                        {new Date(email.created_at || email.updated_at || Date.now()).toISOString().slice(0,10)}
                      </Typography>
                    </>
                  }
                  primaryTypographyProps={{
                    variant: 'subtitle2',
                    component: 'div',
                    sx: { fontWeight: 500 }
                  }}
                  secondaryTypographyProps={{ component: 'div' }}
                />
              </ListItem>
              {index < emails.length - 1 && <Divider />}
            </Box>
          ))}
        </List>
      </Paper>

      {/* Email Content Area */}
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column' }} className="slide-in-right">
        {selectedEmail ? (
          <Paper
            elevation={6}
            sx={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              borderRadius: 3,
              overflow: 'hidden',
              backdropFilter: 'blur(20px)',
              backgroundColor: 'rgba(255, 255, 255, 0.95)',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
            }}
          >
            {/* Email Header */}
            <Box
              sx={{
                p: 4,
                background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.05) 0%, rgba(118, 75, 162, 0.05) 100%)',
                borderBottom: '1px solid rgba(102, 126, 234, 0.1)',
              }}
            >
              <Typography 
                variant="h4" 
                sx={{ 
                  fontWeight: 700, 
                  mb: 2,
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                {selectedEmail.subject}
              </Typography>
              <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                <Chip 
                  label={`To: ${selectedEmail.to}`}
                  variant="outlined"
                  sx={{ 
                    borderColor: '#667eea',
                    color: '#667eea',
                    fontWeight: 500,
                  }}
                />
                <Chip 
                  label={new Date(selectedEmail.created_at || selectedEmail.updated_at || Date.now()).toLocaleDateString()}
                  variant="outlined"
                  sx={{ 
                    borderColor: '#764ba2',
                    color: '#764ba2',
                    fontWeight: 500,
                  }}
                />
              </Box>
            </Box>

            {/* Email Body */}
            <Box sx={{ flex: 1, p: 4, overflow: 'auto' }}>
              <Typography
                variant="body1"
                sx={{
                  lineHeight: 1.8,
                  whiteSpace: 'pre-line',
                  fontFamily: 'inherit',
                  fontSize: '1.1rem',
                  color: 'text.primary',
                }}
              >
                {selectedEmail.body}
              </Typography>
            </Box>
          </Paper>
        ) : (
          <Paper
            elevation={6}
            sx={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 3,
              backdropFilter: 'blur(20px)',
              backgroundColor: 'rgba(255, 255, 255, 0.95)',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
            }}
          >
            <Box sx={{ textAlign: 'center' }}>
              <EmailIcon 
                sx={{ 
                  fontSize: 80, 
                  color: '#667eea', 
                  mb: 2,
                  opacity: 0.6,
                }}
                className="float"
              />
              <Typography 
                variant="h5" 
                sx={{ 
                  fontWeight: 600,
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  mb: 1,
                }}
              >
                Select an email to view
              </Typography>
              <Typography variant="body1" color="text.secondary">
                Choose an email from the sidebar to read its content
              </Typography>
            </Box>
          </Paper>
        )}
      </Box>

      {/* Compose Email FAB */}
      <Fab
        color="primary"
        size="large"
        sx={{
          position: 'fixed',
          bottom: 32,
          right: 32,
          zIndex: 1000,
          width: 64,
          height: 64,
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          boxShadow: '0 8px 24px rgba(102, 126, 234, 0.4)',
          '&:hover': {
            background: 'linear-gradient(135deg, #5a67d8 0%, #6b46c1 100%)',
            transform: 'scale(1.1)',
            boxShadow: '0 12px 32px rgba(102, 126, 234, 0.6)',
          },
        }}
        onClick={() => setComposeOpen(true)}
        className="float"
      >
        <EditIcon sx={{ fontSize: 28 }} />
      </Fab>

      {/* Compose Email Modal */}
      <Modal
        open={composeOpen}
        onClose={handleComposeClose}
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backdropFilter: 'blur(10px)',
        }}
      >
        <Paper
          sx={{
            width: '90%',
            maxWidth: 700,
            maxHeight: '90vh',
            overflow: 'auto',
            p: 0,
            borderRadius: 4,
            backdropFilter: 'blur(20px)',
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.15)',
          }}
          className="fade-in"
        >
          {/* Modal Header */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              p: 3,
              background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.08) 0%, rgba(118, 75, 162, 0.08) 100%)',
              borderBottom: '1px solid rgba(102, 126, 234, 0.1)',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <EditIcon sx={{ color: '#667eea', fontSize: 28 }} />
              <Typography 
                variant="h5" 
                sx={{ 
                  fontWeight: 700,
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                Compose Email
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {(aiType === 'sales' || aiType === 'followup') && (
                <Chip 
                  size="small" 
                  label={`${aiType[0].toUpperCase()}${aiType.slice(1)} Assistant`} 
                  sx={{
                    background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%)',
                    border: '2px solid #667eea',
                    color: '#667eea',
                    fontWeight: 600,
                  }}
                />
              )}
              <IconButton 
                onClick={handleComposeClose} 
                size="small"
                sx={{
                  color: '#667eea',
                  '&:hover': {
                    backgroundColor: 'rgba(102, 126, 234, 0.1)',
                  },
                }}
              >
                <CloseIcon />
              </IconButton>
            </Box>
          </Box>

          {/* Compose Form */}
          <Box sx={{ p: 4 }}>
            <Stack spacing={3}>
              <TextField
                fullWidth
                label="To"
                variant="outlined"
                value={composeData.to}
                onChange={(e) => handleComposeChange('to', e.target.value)}
                placeholder="recipient@example.com"
              />
              <TextField
                fullWidth
                label="CC"
                variant="outlined"
                value={composeData.cc}
                onChange={(e) => handleComposeChange('cc', e.target.value)}
                placeholder="cc@example.com"
              />
              <TextField
                fullWidth
                label="BCC"
                variant="outlined"
                value={composeData.bcc}
                onChange={(e) => handleComposeChange('bcc', e.target.value)}
                placeholder="bcc@example.com"
              />
              <TextField
                fullWidth
                label="Subject"
                variant="outlined"
                value={composeData.subject}
                onChange={(e) => handleComposeChange('subject', e.target.value)}
                placeholder="Email subject"
                InputProps={{
                  endAdornment: composeData.subject && (
                    <Chip
                      size="small"
                      label="AI Generated"
                      color="primary"
                      variant="outlined"
                      sx={{ mr: 1 }}
                    />
                  ),
                }}
              />
              
              {/* Body field with integrated AI button */}
              <Box sx={{ position: 'relative' }}>
                <TextField
                  fullWidth
                  label="Body"
                  variant="outlined"
                  multiline
                  rows={8}
                  value={composeData.body}
                  onChange={(e) => handleComposeChange('body', e.target.value)}
                  placeholder="Write your email here..."
                  sx={{
                    '& .MuiInputBase-root': {
                      position: 'relative',
                      pr: 6, // Add padding to make room for AI button
                    },
                  }}
                />
                
                {/* AI Generate Button - appears when compose modal is open */}
                {composeOpen && (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<AIIcon />}
                    onClick={() => setAiModalOpen(true)}
                    sx={{
                      position: 'absolute',
                      top: 8,
                      right: 8,
                      minWidth: 'auto',
                      px: 1.5,
                      py: 0.5,
                      fontSize: '0.75rem',
                      borderColor: 'primary.main',
                      color: 'primary.main',
                      bgcolor: 'background.paper',
                      boxShadow: 1,
                      '&:hover': {
                        borderColor: 'primary.dark',
                        bgcolor: 'primary.50',
                        boxShadow: 2,
                      },
                      zIndex: 1,
                    }}
                  >
                    AI ✨
                  </Button>
                )}
                
                {/* AI Generated indicator for body */}
                {composeData.body && composeData.body.includes('Regarding') && (
                  <Chip
                    size="small"
                    label="AI Generated"
                    color="primary"
                    variant="outlined"
                    sx={{
                      position: 'absolute',
                      bottom: 8,
                      right: 8,
                      bgcolor: 'background.paper',
                    }}
                  />
                )}
              </Box>
            </Stack>

            {/* Action Buttons */}
            <Box sx={{ display: 'flex', gap: 2, mt: 4 }}>
              <Button
                variant="contained"
                size="large"
                startIcon={<SendIcon />}
                onClick={handleComposeSend}
                sx={{ 
                  flex: 1,
                  py: 1.5,
                  fontSize: '1.1rem',
                  fontWeight: 600,
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  boxShadow: '0 4px 12px rgba(102, 126, 234, 0.4)',
                  '&:hover': {
                    background: 'linear-gradient(135deg, #5a67d8 0%, #6b46c1 100%)',
                    boxShadow: '0 6px 20px rgba(102, 126, 234, 0.6)',
                    transform: 'translateY(-1px)',
                  },
                }}
              >
                Send Email
              </Button>
              <Button 
                variant="outlined" 
                size="large"
                onClick={handleComposeClose}
                sx={{
                  py: 1.5,
                  px: 3,
                  borderWidth: 2,
                  borderColor: '#667eea',
                  color: '#667eea',
                  fontWeight: 600,
                  '&:hover': {
                    borderWidth: 2,
                    backgroundColor: 'rgba(102, 126, 234, 0.05)',
                    borderColor: '#5a67d8',
                  },
                }}
              >
                Cancel
              </Button>
            </Box>
          </Box>
        </Paper>
      </Modal>

      {/* AI Prompt Modal */}
      <Modal
        open={aiModalOpen}
        onClose={handleAiModalClose}
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backdropFilter: 'blur(10px)',
        }}
      >
        <Paper
          sx={{
            width: '90%',
            maxWidth: 600,
            p: 0,
            borderRadius: 4,
            backdropFilter: 'blur(20px)',
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.15)',
          }}
          className="fade-in"
        >
          {/* AI Modal Header */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              p: 3,
              background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.08) 0%, rgba(118, 75, 162, 0.08) 100%)',
              borderBottom: '1px solid rgba(102, 126, 234, 0.1)',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <AIIcon 
                sx={{ 
                  color: '#667eea', 
                  fontSize: 32,
                  filter: 'drop-shadow(0 2px 4px rgba(102, 126, 234, 0.3))',
                }} 
              />
              <Typography 
                variant="h5" 
                sx={{ 
                  fontWeight: 700,
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                Generate with AI ✨
              </Typography>
            </Box>
            <IconButton 
              onClick={handleAiModalClose} 
              size="small"
              sx={{
                color: '#667eea',
                '&:hover': {
                  backgroundColor: 'rgba(102, 126, 234, 0.1)',
                },
              }}
            >
              <CloseIcon />
            </IconButton>
          </Box>

          {/* AI Prompt Form */}
          <Box sx={{ p: 4 }}>
            <Typography 
              variant="body1" 
              color="text.secondary" 
              sx={{ 
                mb: 3,
                fontSize: '1.1rem',
                lineHeight: 1.6,
              }}
            >
              Describe what you want your email to be about, and our AI will generate the perfect subject and body for you.
            </Typography>
            
            <TextField
              fullWidth
              label="Email Purpose"
              variant="outlined"
              multiline
              rows={4}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="e.g., Meeting request for Tuesday, Follow up on project proposal, Thank you for the interview, Demo our new product..."
              disabled={aiLoading}
              sx={{ 
                mb: 4,
                '& .MuiOutlinedInput-root': {
                  fontSize: '1.1rem',
                },
              }}
            />

            {/* AI Action Buttons */}
            <Box sx={{ display: 'flex', gap: 3 }}>
              <Button
                variant="contained"
                size="large"
                startIcon={aiLoading ? <CircularProgress size={24} color="inherit" /> : <AIIcon sx={{ fontSize: 24 }} />}
                onClick={handleAiGenerate}
                disabled={!aiPrompt.trim() || aiLoading}
                sx={{ 
                  flex: 1,
                  py: 1.5,
                  fontSize: '1.1rem',
                  fontWeight: 600,
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  boxShadow: '0 4px 12px rgba(102, 126, 234, 0.4)',
                  '&:hover': {
                    background: 'linear-gradient(135deg, #5a67d8 0%, #6b46c1 100%)',
                    boxShadow: '0 6px 20px rgba(102, 126, 234, 0.6)',
                    transform: 'translateY(-1px)',
                  },
                  '&:disabled': {
                    background: 'rgba(102, 126, 234, 0.3)',
                  },
                }}
              >
                {aiLoading ? 'Generating...' : 'Generate Email'}
              </Button>
              <Button 
                variant="outlined" 
                size="large"
                onClick={handleAiModalClose}
                disabled={aiLoading}
                sx={{
                  py: 1.5,
                  px: 3,
                  borderWidth: 2,
                  borderColor: '#667eea',
                  color: '#667eea',
                  fontWeight: 600,
                  '&:hover': {
                    borderWidth: 2,
                    backgroundColor: 'rgba(102, 126, 234, 0.05)',
                    borderColor: '#5a67d8',
                  },
                }}
              >
                Cancel
              </Button>
            </Box>

            {aiLoading && (
              <Box sx={{ mt: 4, textAlign: 'center' }}>
                <Box 
                  sx={{ 
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 2,
                    px: 3,
                    py: 2,
                    borderRadius: 3,
                    background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%)',
                    border: '1px solid rgba(102, 126, 234, 0.2)',
                  }}
                  className="pulse"
                >
                  <CircularProgress size={20} sx={{ color: '#667eea' }} />
                  <Typography 
                    variant="body1" 
                    sx={{ 
                      color: '#667eea',
                      fontWeight: 500,
                    }}
                  >
                    AI is crafting your email... ✨
                  </Typography>
                </Box>
              </Box>
            )}
          </Box>
        </Paper>
      </Modal>
    </Box>
  );
}
