import React, { useState, useEffect } from "react";
import { Search, Plus, Phone, Video, MoreHorizontal, Send, Paperclip, Mic, Smile, X, Check, UserPlus, UserMinus } from "lucide-react";
import io from "socket.io-client";

// Mock API functions - replace with your actual API calls
const API_BASE = import.meta.env.VITE_API_BASE_URL1 || 'http://localhost:5000';

const mockApiCalls = {
  getEmployees: async () => [
    { _id: '1', username: 'john_doe', firstName: 'John', lastName: 'Doe', role: 'Developer' },
    { _id: '2', username: 'jane_smith', firstName: 'Jane', lastName: 'Smith', role: 'Designer' },
    { _id: '3', username: 'mike_johnson', firstName: 'Mike', lastName: 'Johnson', role: 'Manager' },
  ],
  getContacts: async (userId) => [
    { _id: '1', username: 'john_doe', firstName: 'John', lastName: 'Doe', lastMessage: 'Hey there!', lastSeen: '9:54 PM', online: true },
  ],
  sendContactRequest: async (fromId, toId) => ({ success: true }),
  getContactRequests: async (userId) => [
    { _id: '1', fromUser: { username: 'mike_johnson', firstName: 'Mike', lastName: 'Johnson' }, status: 0 }
  ],
  respondToRequest: async (requestId, accept) => ({ success: true }),
  getChats: async (chatId) => [],
  sendMessage: async (messageData) => ({ success: true })
};

function Messages() {
  const [currentUser] = useState({ _id: 'current_user', username: 'current_user', firstName: 'Current', lastName: 'User' });
  const [contacts, setContacts] = useState([]);
  const [selectedContact, setSelectedContact] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [showAddContact, setShowAddContact] = useState(false);
  const [availableEmployees, setAvailableEmployees] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [contactRequests, setContactRequests] = useState([]);
  const [showRequests, setShowRequests] = useState(false);

  // Socket connection
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    const newSocket = io(API_BASE, {
      transports: ["websocket"],
      withCredentials: true,
    });
    setSocket(newSocket);

    newSocket.on("receive_message", (data) => {
      setMessages(prev => [...prev, data]);
    });

    newSocket.on("contact_request", (data) => {
      setContactRequests(prev => [...prev, data]);
    });

    return () => newSocket.close();
  }, []);

  useEffect(() => {
    loadContacts();
    loadContactRequests();
  }, []);

  const loadContacts = async () => {
    try {
      const contactsData = await mockApiCalls.getContacts(currentUser._id);
      setContacts(contactsData);
    } catch (error) {
      console.error('Error loading contacts:', error);
    }
  };

  const loadAvailableEmployees = async () => {
    try {
      const employees = await mockApiCalls.getEmployees();
      const contactIds = contacts.map(c => c._id);
      const available = employees.filter(emp => 
        emp._id !== currentUser._id && 
        !contactIds.includes(emp._id)
      );
      setAvailableEmployees(available);
    } catch (error) {
      console.error('Error loading employees:', error);
    }
  };

  const loadContactRequests = async () => {
    try {
      const requests = await mockApiCalls.getContactRequests(currentUser._id);
      setContactRequests(requests);
    } catch (error) {
      console.error('Error loading contact requests:', error);
    }
  };

  const sendContactRequest = async (employeeId) => {
    try {
      await mockApiCalls.sendContactRequest(currentUser._id, employeeId);
      alert('Contact request sent!');
      setShowAddContact(false);
      loadAvailableEmployees();
    } catch (error) {
      console.error('Error sending contact request:', error);
    }
  };

  const handleContactRequest = async (requestId, accept) => {
    try {
      await mockApiCalls.respondToRequest(requestId, accept);
      if (accept) {
        loadContacts();
      }
      loadContactRequests();
    } catch (error) {
      console.error('Error handling contact request:', error);
    }
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || !selectedContact) return;

    const messageData = {
      from: currentUser._id,
      to: selectedContact._id,
      text: newMessage,
      timestamp: new Date(),
    };

    try {
      await mockApiCalls.sendMessage(messageData);
      if (socket) {
        socket.emit("send_message", messageData);
      }
      setMessages(prev => [...prev, { ...messageData, fromMe: true }]);
      setNewMessage("");
    } catch (error) {
      console.error('Error sending message:', error);
    }
  };

  const filteredEmployees = availableEmployees.filter(emp =>
    emp.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
    `${emp.firstName} ${emp.lastName}`.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex h-screen bg-white text-black max-h-[90%]">
      {/* Sidebar */}
      <div className="w-80 bg-gray-50 border-r flex flex-col">
        {/* Header */}
        <div className="p-4 bg-white border-b">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-2xl font-bold text-blue-600">Messages</h1>
            <div className="flex gap-2">
              {contactRequests.length > 0 && (
                <button
                  onClick={() => setShowRequests(!showRequests)}
                  className="p-2 hover:bg-gray-100 rounded-full relative"
                >
                  <UserPlus className="w-5 h-5" />
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                    {contactRequests.length}
                  </span>
                </button>
              )}
              <button
                onClick={() => {
                  setShowAddContact(true);
                  loadAvailableEmployees();
                }}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
          </div>
          
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-gray-400" />
            <input
              type="text"
              placeholder="Search"
              className="w-full pl-10 pr-4 py-2 bg-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Contact Requests */}
        {showRequests && (
          <div className="p-4 bg-blue-50 border-b">
            <h3 className="font-semibold mb-2">Contact Requests</h3>
            {contactRequests.map(request => (
              <div key={request._id} className="flex items-center justify-between p-2 bg-white rounded mb-2">
                <span className="text-sm">{request.fromUser.firstName} {request.fromUser.lastName}</span>
                <div className="flex gap-1">
                  <button
                    onClick={() => handleContactRequest(request._id, true)}
                    className="p-1 text-green-600 hover:bg-green-100 rounded"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleContactRequest(request._id, false)}
                    className="p-1 text-red-600 hover:bg-red-100 rounded"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Contacts List */}
        <div className="flex-1 overflow-y-auto">
          {contacts.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              <UserPlus className="w-12 h-12 mx-auto mb-4 text-gray-300" />
              <p className="text-lg font-medium mb-2">No contacts yet</p>
              <p className="text-sm">Add contacts to start messaging</p>
              <button
                onClick={() => {
                  setShowAddContact(true);
                  loadAvailableEmployees();
                }}
                className="mt-4 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
              >
                Add Contact
              </button>
            </div>
          ) : (
            contacts.map(contact => (
              <div
                key={contact._id}
                onClick={() => setSelectedContact(contact)}
                className={`p-4 cursor-pointer hover:bg-gray-100 border-b ${
                  selectedContact?._id === contact._id ? 'bg-blue-50' : ''
                }`}
              >
                <div className="flex items-center">
                  <div className="relative">
                    <div className="w-12 h-12 bg-blue-500 rounded-full flex items-center justify-center text-white font-semibold">
                      {contact.firstName[0]}{contact.lastName[0]}
                    </div>
                    {contact.online && (
                      <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-white"></div>
                    )}
                  </div>
                  <div className="ml-3 flex-1">
                    <div className="flex justify-between items-center">
                      <h3 className="font-semibold">{contact.firstName} {contact.lastName}</h3>
                      <span className="text-xs text-gray-500">{contact.lastSeen}</span>
                    </div>
                    <p className="text-sm text-gray-600 truncate">{contact.lastMessage}</p>
                    {contact.online && <p className="text-xs text-green-600">Online</p>}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col">
        {selectedContact ? (
          <>
            {/* Chat Header */}
            <div className="p-4 bg-white border-b flex items-center justify-between">
              <div className="flex items-center">
                <div className="relative">
                  <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center text-white font-semibold">
                    {selectedContact.firstName[0]}{selectedContact.lastName[0]}
                  </div>
                  {selectedContact.online && (
                    <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-white"></div>
                  )}
                </div>
                <div className="ml-3">
                  <h2 className="font-semibold">{selectedContact.firstName} {selectedContact.lastName}</h2>
                  <p className="text-sm text-green-600">{selectedContact.online ? 'Online' : 'Offline'}</p>
                </div>
              </div>
              <div className="flex gap-3">
                <button className="p-2 hover:bg-gray-100 rounded-full">
                  <Phone className="w-5 h-5 text-blue-600" />
                </button>
                <button className="p-2 hover:bg-gray-100 rounded-full">
                  <Video className="w-5 h-5 text-blue-600" />
                </button>
                <button className="p-2 hover:bg-gray-100 rounded-full">
                  <MoreHorizontal className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 bg-gray-50">
              {messages.length === 0 ? (
                <div className="text-center text-gray-500 mt-8">
                  <p>Start your conversation with {selectedContact.firstName}</p>
                </div>
              ) : (
                messages.map((msg, index) => (
                  <div
                    key={index}
                    className={`mb-4 flex ${msg.fromMe ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                        msg.fromMe
                          ? 'bg-blue-500 text-white'
                          : 'bg-white text-gray-800 border'
                      }`}
                    >
                      <p>{msg.text}</p>
                      <p className={`text-xs mt-1 ${msg.fromMe ? 'text-blue-100' : 'text-gray-500'}`}>
                        {new Date(msg.timestamp).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Message Input */}
            <div className="p-4 bg-white border-t">
              <div className="flex items-center gap-3">
                <button className="p-2 hover:bg-gray-100 rounded-full">
                  <Smile className="w-5 h-5 text-gray-500" />
                </button>
                <div className="flex-1 flex items-center bg-gray-100 rounded-full px-4 py-2">
                  <input
                    type="text"
                    placeholder="Write a message..."
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                    className="flex-1 bg-transparent focus:outline-none"
                  />
                  <button className="p-1 hover:bg-gray-200 rounded-full mr-2">
                    <Paperclip className="w-4 h-4 text-gray-500" />
                  </button>
                  <button className="p-1 hover:bg-gray-200 rounded-full">
                    <Mic className="w-4 h-4 text-gray-500" />
                  </button>
                </div>
                <button
                  onClick={sendMessage}
                  className="p-2 bg-blue-500 text-white rounded-full hover:bg-blue-600"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center bg-gray-50">
            <div className="text-center text-gray-500">
              <div className="w-16 h-16 bg-gray-200 rounded-full mx-auto mb-4 flex items-center justify-center">
                <Search className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Select a conversation</h3>
              <p>Choose from your existing conversations or start a new one</p>
            </div>
          </div>
        )}
      </div>

      {/* Add Contact Modal */}
      {showAddContact && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-96 max-h-96 overflow-hidden">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Add Contact</h3>
              <button
                onClick={() => setShowAddContact(false)}
                className="p-1 hover:bg-gray-100 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="relative mb-4">
              <Search className="w-4 h-4 absolute left-3 top-3 text-gray-400" />
              <input
                type="text"
                placeholder="Search employees..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="max-h-64 overflow-y-auto">
              {filteredEmployees.length === 0 ? (
                <p className="text-center text-gray-500 py-4">No available employees found</p>
              ) : (
                filteredEmployees.map(employee => (
                  <div key={employee._id} className="flex items-center justify-between p-3 hover:bg-gray-50 rounded">
                    <div className="flex items-center">
                      <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center text-white font-semibold">
                        {employee.firstName[0]}{employee.lastName[0]}
                      </div>
                      <div className="ml-3">
                        <p className="font-medium">{employee.firstName} {employee.lastName}</p>
                        <p className="text-sm text-gray-500">@{employee.username}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => sendContactRequest(employee._id)}
                      className="px-3 py-1 text-sm bg-blue-500 text-white rounded hover:bg-blue-600"
                    >
                      Add
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Messages;