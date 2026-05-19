const express = require('express');
const router = express.Router();
const axios = require('axios');
const Booking = require('../models/Booking');
const { authenticate } = require('../middleware/auth');

// Initialize Chapa payment
router.post('/initialize', authenticate, async (req, res) => {
  try {
    const { bookingId } = req.body;

    // Get booking details
    const booking = await Booking.findById(bookingId).populate('movie user');
    
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    // Check if user owns this booking
    if (booking.user._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Prepare Chapa payment data
    const paymentData = {
      amount: booking.totalAmount,
      currency: 'ETB',
      email: booking.user.email,
      first_name: booking.user.name.split(' ')[0],
      last_name: booking.user.name.split(' ')[1] || '',
      phone_number: booking.user.phone || '',
      tx_ref: `CINESEAT-${bookingId}-${Date.now()}`,
      callback_url: `${process.env.CHAPA_CALLBACK_URL}?bookingId=${bookingId}`,
      return_url: `http://localhost:3000/booking-success.html?bookingId=${bookingId}`,
      customization: {
        title: 'CineSeat Movie Booking',
        description: `Booking for ${booking.movie.title} - ${booking.seats.length} seat(s)`
      }
    };

    // Initialize payment with Chapa
    const response = await axios.post(
      'https://api.chapa.co/v1/transaction/initialize',
      paymentData,
      {
        headers: {
          Authorization: `Bearer ${process.env.CHAPA_SECRET_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    // Store transaction reference
    booking.transactionId = paymentData.tx_ref;
    await booking.save();

    res.json({
      message: 'Payment initialized',
      checkoutUrl: response.data.data.checkout_url,
      transactionId: paymentData.tx_ref
    });
  } catch (error) {
    console.error('Payment initialization error:', error.response?.data || error.message);
    res.status(500).json({ 
      message: 'Payment initialization failed', 
      error: error.response?.data?.message || error.message 
    });
  }
});

// Payment callback (webhook)
router.post('/callback', async (req, res) => {
  try {
    const { bookingId } = req.query;
    const { status, tx_ref } = req.body;

    const booking = await Booking.findById(bookingId);
    
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    // Verify payment with Chapa
    const verifyResponse = await axios.get(
      `https://api.chapa.co/v1/transaction/verify/${tx_ref}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.CHAPA_SECRET_KEY}`
        }
      }
    );

    if (verifyResponse.data.status === 'success' && verifyResponse.data.data.status === 'success') {
      booking.paymentStatus = 'completed';
      booking.transactionId = tx_ref;
      await booking.save();
      
      res.json({ message: 'Payment verified successfully' });
    } else {
      booking.paymentStatus = 'failed';
      await booking.save();
      
      res.status(400).json({ message: 'Payment verification failed' });
    }
  } catch (error) {
    console.error('Payment callback error:', error.response?.data || error.message);
    res.status(500).json({ message: 'Payment callback failed' });
  }
});

// Verify payment status
router.get('/verify/:transactionId', authenticate, async (req, res) => {
  try {
    const { transactionId } = req.params;

    const response = await axios.get(
      `https://api.chapa.co/v1/transaction/verify/${transactionId}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.CHAPA_SECRET_KEY}`
        }
      }
    );

    res.json({
      status: response.data.data.status,
      data: response.data.data
    });
  } catch (error) {
    res.status(500).json({ 
      message: 'Payment verification failed', 
      error: error.response?.data?.message || error.message 
    });
  }
});

module.exports = router;
