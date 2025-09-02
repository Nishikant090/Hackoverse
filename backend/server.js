const express = require('express');
const cors = require('cors');
const nodemailer = require('nodemailer');
const twilio = require('twilio');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Initialize Supabase client
const supabaseUrl = process.env.SUPABASE_URL || 'https://wqmmphtokgxnutvhhldl.supabase.co';
const supabaseKey = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndxbW1waHRva2d4bnV0dmhobGRsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTY4MTA3OTMsImV4cCI6MjA3MjM4Njc5M30.D3c8qI2wDjaLYzZBA-y7ldfbW_ARg4_qC821b4q5RvU';
const supabase = createClient(supabaseUrl, supabaseKey);

// Middleware
app.use(cors());
app.use(express.json());

// Email transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// Twilio client
const twilioClient = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

// Test route
app.get('/api/test', (req, res) => {
  res.json({ message: 'Hello from the backend!' });
});

// Create booking
app.post('/api/bookings', async (req, res) => {
  try {
    const { guestName, guestEmail, guestPhone, serviceType, scheduledDate, notes } = req.body;
    
    // Generate booking ID
    const bookingId = `B-${Math.random().toString(36).substr(2, 8).toUpperCase()}`;
    
    // Create booking object
    const booking = {
      id: bookingId,
      guest_name: guestName,
      guest_email: guestEmail,
      guest_phone: guestPhone,
      service_type: serviceType,
      scheduled_date: scheduledDate,
      notes: notes || null,
      created_at: new Date().toISOString(),
      status: 'confirmed'
    };
    
    // Save to Supabase
    const { data, error } = await supabase
      .from('bookings')
      .insert([booking])
      .select();
      
    if (error) {
      console.error('Error saving to Supabase:', error);
      throw new Error('Failed to save booking');
    }
    
    // Send email confirmation
    await transporter.sendMail({
      from: `"Hackoverse" <${process.env.EMAIL_USER}>`,
      to: guestEmail,
      subject: 'Booking Confirmed',
      html: `
        <h2>Booking Confirmed!</h2>
        <p>Dear ${guestName},</p>
        <p>Your booking has been confirmed. Here are the details:</p>
        <ul>
          <li>Booking ID: ${bookingId}</li>
          <li>Service: ${serviceType}</li>
          <li>Date: ${new Date(scheduledDate).toLocaleDateString()}</li>
        </ul>
        <p>Thank you for choosing our service!</p>
      `,
    });
    
    // Send SMS confirmation
    if (process.env.TWILIO_PHONE_NUMBER) {
      await twilioClient.messages.create({
        body: `Hi ${guestName}, your booking (${bookingId}) is confirmed for ${serviceType} on ${new Date(scheduledDate).toLocaleDateString()}. Thank you!`,
        from: process.env.TWILIO_PHONE_NUMBER,
        to: `+91${guestPhone}` // Assuming Indian phone numbers
      });
    }
    
    res.status(201).json({ success: true, bookingId });
  } catch (error) {
    console.error('Error creating booking:', error);
    res.status(500).json({ success: false, error: 'Failed to create booking' });
  }
});

// Get booking details
app.get('/api/bookings/:id', async (req, res) => {
  try {
    const { data: booking, error } = await supabase
      .from('bookings')
      .select('*')
      .eq('id', req.params.id)
      .single();
      
    if (error || !booking) {
      return res.status(404).json({ success: false, error: 'Booking not found' });
    }
    
    res.json({ success: true, data: booking });
  } catch (error) {
    console.error('Error fetching booking:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch booking' });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
