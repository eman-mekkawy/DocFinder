try {
  require('./routes/userRoutes');
  console.log('Routes loaded successfully');
} catch(e) {
  console.error('Error:', e.message);
  console.error(e.stack.split('\n').slice(0, 5).join('\n'));
}
