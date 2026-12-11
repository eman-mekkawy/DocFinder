import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Heart,
  HeartPulse,
  Mail,
  MailOpen,
  Phone,
  MapPin,
  Clock,
  ChevronDown,
  Send,
  Info,
  CircleCheck,
  ArrowRight,
  Stethoscope,
  CalendarCheck,
  Hospital,
  UserRound,
} from 'lucide-react';
import './ContactUs.css';

const INFO_CARDS = [
  { icon: MailOpen, title: 'Email Address', primary: 'support@docfinder.com', secondary: 'We usually reply within 24 hours.' },
  { icon: Phone, title: 'Phone Number', primary: '+20 123 456 7890', secondary: 'Available Sunday - Thursday 9:00 AM - 6:00 PM' },
  { icon: MapPin, title: 'Office Location', primary: 'Cairo, Egypt', secondary: 'Our team is based in Cairo and ready to assist you.' },
  { icon: Clock, title: 'Working Hours', primary: 'Sunday - Thursday 9:00 AM - 6:00 PM', secondary: "We're closed on Fridays and official holidays." },
];

const DIRECT_CONTACT = [
  { icon: Mail, label: 'support@docfinder.com' },
  { icon: Phone, label: '+20 123 456 7890' },
  { icon: MapPin, label: 'Cairo, Egypt' },
];

const SUBJECTS = [
  { value: 'general', label: 'General Inquiry' },
  { value: 'appointment', label: 'Appointment Support' },
  { value: 'clinic', label: 'Register a Clinic / Doctor' },
  { value: 'feedback', label: 'Feedback & Suggestions' },
];

const HELP_CARDS = [
  { icon: Stethoscope, title: 'Find a Doctor', desc: 'Search verified doctors by name, specialty or clinic area.', link: 'Browse doctors', to: '/doctors' },
  { icon: CalendarCheck, title: 'Book an Appointment', desc: 'Pick a doctor and confirm your booking online in a few steps.', link: 'Book now', to: '/booking' },
  { icon: Hospital, title: 'Explore Clinics', desc: 'See our clinics across Cairo with their phone numbers and addresses.', link: 'View clinics', to: '/clinics' },
  { icon: UserRound, title: 'Join as a Clinic or Doctor', desc: 'Want to list your clinic or practice on DocFinder? Send us a message.', link: 'Contact us', to: '/signup' },
];

const FAQS = [
  { question: 'How can I find a doctor?', answer: 'You can use the "Find Doctors" page to search by specialty, city, or doctor\'s name and view verified patient reviews.' },
  { question: 'How can I contact a clinic?', answer: 'Visit the "Clinics" section, choose your preferred clinic, and click "View Details" to see their direct phone number and address.' },
  { question: 'How do I book an appointment?', answer: 'Select your doctor or clinic, pick an available date and time slot, and confirm your booking instantly online.' },
  { question: 'How can I report incorrect information?', answer: 'Use the contact form above, select "Feedback & Suggestions", and let us know the clinic or doctor details so we can update them immediately.' },
];

const EMPTY_FORM = { fullName: '', emailAddress: '', subject: '', message: '' };

export default function ContactUs() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitted, setSubmitted] = useState(false);
  const [openFaq, setOpenFaq] = useState(null);

  const updateField = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    setForm(EMPTY_FORM);
  };

  return (
    <main className="contact-page-wrapper">
      <section className="contact-hero">
        <div className="container hero-grid">
          <div className="hero-content">
            <span className="section-pill">Contact Us</span>
            <h1 className="hero-title">Contact Us</h1>
            <p className="hero-lead">We&apos;re here to help you with your healthcare journey.</p>
            <p className="hero-desc">
              Have a question, suggestion, or need support?<br />
              Our team is ready to assist you. Feel free to reach out<br />
              &mdash; we&apos;d love to hear from you!
            </p>
          </div>

          <div className="hero-visual">
            <img src="/photos/doc.jpeg" alt="Doctor ready to help" className="hero-doctor-img" />

            <div className="floating-note">
              <span>We&apos;re<br />Here<br />for You</span>
              <Heart size={18} />
            </div>

            <div className="floating-heart-badge">
              <HeartPulse size={28} />
            </div>
          </div>
        </div>
      </section>

      <section className="contact-info-section">
        <div className="container">
          <div className="section-header">
            <span className="section-pill">Get in Touch</span>
            <h2>Contact Information</h2>
            <p>You can reach us through any of the following channels.<br />We&apos;ll get back to you as soon as possible.</p>
          </div>

          <div className="info-cards-grid">
            {INFO_CARDS.map((card) => {
              const IconComp = card.icon;
              return (
                <div className="info-card" key={card.title}>
                  <div className="info-icon"><IconComp size={18} /></div>
                  <h3>{card.title}</h3>
                  <p className="info-primary">{card.primary}</p>
                  <p className="info-secondary">{card.secondary}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="contact-form-section">
        <div className="container">
          <div className="form-wrapper-card">
            <div className="form-left-panel">
              <div>
                <span className="section-pill">Send Us a Message</span>
                <h2>We&apos;d Love to Hear<br />From You</h2>
                <p className="form-desc">
                  Fill out the form and we&apos;ll get back to you as soon as possible. Whether it&apos;s a question, feedback, or support request &mdash; we&apos;re here to help.
                </p>

                <ul className="direct-contact-list">
                  {DIRECT_CONTACT.map((item) => {
                    const IconComp = item.icon;
                    return (
                      <li key={item.label}>
                        <span className="list-icon"><IconComp size={12} /></span>
                        <span>{item.label}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="handwritten-tagline">
                <span>Your health<br />matters</span>
                <Heart size={18} />
              </div>
            </div>

            <div className="form-right-panel">
              <form onSubmit={onSubmit}>
                <div className="form-row-two">
                  <div className="form-group">
                    <label htmlFor="fullName">Full Name <span>*</span></label>
                    <input type="text" id="fullName" placeholder="Enter your full name" value={form.fullName} onChange={updateField('fullName')} required />
                  </div>

                  <div className="form-group">
                    <label htmlFor="emailAddress">Email Address <span>*</span></label>
                    <input type="email" id="emailAddress" placeholder="Enter your email address" value={form.emailAddress} onChange={updateField('emailAddress')} required />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="subject">Subject <span>*</span></label>
                  <div className="select-wrapper">
                    <select id="subject" value={form.subject} onChange={updateField('subject')} required>
                      <option value="" disabled>Select a subject</option>
                      {SUBJECTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </select>
                    <ChevronDown size={11} />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="message">Message <span>*</span></label>
                  <textarea id="message" rows="5" placeholder="Type your message here..." value={form.message} onChange={updateField('message')} required></textarea>
                </div>

                <div className="form-submit-row">
                  <button type="submit" className="btn-send-msg">
                    Send Message <Send size={14} />
                  </button>
                </div>

                <div className={`form-footer-note ${submitted ? 'is-success' : ''}`}>
                  {submitted ? (
                    <>
                      <CircleCheck size={14} className="form-status-icon" />
                      <span>Thank you! Your message has been sent successfully.</span>
                    </>
                  ) : (
                    <>
                      <Info size={14} />
                      <span>Your message will be sent to our support team and we&apos;ll get back to you soon.</span>
                    </>
                  )}
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>

      <section className="help-section">
        <div className="container">
          <div className="section-header">
            <span className="section-pill">Quick Help</span>
            <h2>How Can We Help You?</h2>
            <p>Choose what you need and we will take you to the right place.</p>
          </div>
          <div className="help-grid">
            {HELP_CARDS.map((card) => {
              const IconComp = card.icon;
              return (
                <Link className="help-card" key={card.title} to={card.to}>
                  <span className="help-icon"><IconComp size={22} /></span>
                  <h3>{card.title}</h3>
                  <p>{card.desc}</p>
                  <span className="help-link">{card.link} <ArrowRight size={14} /></span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="faq-section">
        <div className="container">
          <div className="faq-header-row">
            <div>
              <span className="section-pill">FAQ</span>
              <h2>Frequently Asked Questions</h2>
              <p>Find quick answers to the most common questions.</p>
            </div>
            <Link to="/contact" className="view-all-faqs">View all FAQs <ArrowRight size={14} /></Link>
          </div>

          <div className="faq-grid">
            {FAQS.map((faq, index) => (
              <div className={`faq-item ${openFaq === index ? 'active' : ''}`} key={faq.question}>
                <button className="faq-question" type="button" onClick={() => setOpenFaq(openFaq === index ? null : index)}>
                  <span>{faq.question}</span>
                  <ChevronDown size={12} />
                </button>
                <div className="faq-answer">
                  <p>{faq.answer}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
