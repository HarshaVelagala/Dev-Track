const getHealth = (req, res) => {
  res.status(200).json({
    success: true,
    status: 'ok',
    message: 'DevTrack API is running',
  });
};

module.exports = { getHealth };
