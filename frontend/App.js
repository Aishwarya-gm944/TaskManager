import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Modal,
  Alert,
  ScrollView,
  ActivityIndicator,
} from 'react-native';

import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = 'http://10.0.2.2:5001/api/tasks';
const THEME_KEY = 'taskflow_theme';

const languages = [
  'javascript',
  'python',
  'java',
  'cpp',
  'html',
  'css',
  'sql',
  'other',
];

// Always keep dates as YYYY-MM-DD.
// This also converts older ISO date strings into date-only values.
const normalizeDate = value => {
  if (!value) return '';

  const dateString = String(value).trim();

  if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    return dateString;
  }

  if (/^\d{4}-\d{2}-\d{2}T/.test(dateString)) {
    return dateString.slice(0, 10);
  }

  return dateString;
};

const getToday = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

const isValidDate = value => {
  if (!value) return true;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
};

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [isDarkMode, setIsDarkMode] = useState(false);
  const [themeLoaded, setThemeLoaded] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [category, setCategory] = useState('Personal');
  const [dueDate, setDueDate] = useState('');

  const [codeSnippet, setCodeSnippet] = useState('');
  const [codeLanguage, setCodeLanguage] = useState('javascript');

  const [searchQuery, setSearchQuery] = useState('');

  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [sortBy, setSortBy] = useState('Newest');

  const colors = isDarkMode
    ? {
        background: '#15141B',
        card: '#24222D',
        secondaryCard: '#2D2A38',
        text: '#F5F3FA',
        secondaryText: '#AAA5B8',
        border: '#403B4C',
        input: '#302D3A',
        accent: '#8B72F5',
        accentLight: '#39304F',
        white: '#FFFFFF',
        danger: '#FF7373',
        success: '#53C995',
        overlay: 'rgba(0,0,0,0.75)',
      }
    : {
        background: '#F5F6FA',
        card: '#FFFFFF',
        secondaryCard: '#F0ECFF',
        text: '#292929',
        secondaryText: '#777777',
        border: '#E5E0F2',
        input: '#FFFFFF',
        accent: '#6045D8',
        accentLight: '#EDE8FF',
        white: '#FFFFFF',
        danger: '#E34C4C',
        success: '#329B70',
        overlay: 'rgba(0,0,0,0.5)',
      };

  const styles = createStyles(colors);

  // LOAD TASKS AND THEME
  useEffect(() => {
    const loadAppData = async () => {
      try {
        // Load saved theme
        const savedTheme = await AsyncStorage.getItem(THEME_KEY);

        if (savedTheme !== null) {
          setIsDarkMode(savedTheme === 'dark');
        }

        // Load tasks from backend
        const response = await fetch(API_URL);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || 'Unable to load tasks');
        }

        const serverTasks = Array.isArray(data.tasks) ? data.tasks : [];

        const updatedTasks = serverTasks.map(task => ({
          ...task,
          id: String(task._id),
          dueDate: normalizeDate(task.dueDate),
          codeSnippet: task.codeSnippet || '',
          codeLanguage: task.codeLanguage || 'javascript',
        }));

        setTasks(updatedTasks);
      } catch (error) {
        console.log('Error loading app data:', error);

        Alert.alert(
          'Connection Error',
          'Unable to load tasks. Please check whether your backend is running.'
        );
      } finally {
        setIsLoading(false);
        setThemeLoaded(true);
      }
    };

    loadAppData();
  }, []);

  // SAVE THEME
  useEffect(() => {
    const saveTheme = async () => {
      if (!themeLoaded) return;

      try {
        await AsyncStorage.setItem(
          THEME_KEY,
          isDarkMode ? 'dark' : 'light'
        );
      } catch (error) {
        console.log('Error saving theme:', error);
      }
    };

    saveTheme();
  }, [isDarkMode, themeLoaded]);

  // CHANGE THEME
  const toggleTheme = () => {
    setIsDarkMode(previous => !previous);
  };

  // RESET FORM
  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setPriority('Medium');
    setCategory('Personal');
    setDueDate('');
    setCodeSnippet('');
    setCodeLanguage('javascript');
  };

  // CLOSE MODAL
  const closeModal = () => {
    setModalVisible(false);
    resetForm();
  };

  // SAVE TASK
  const saveTask = async () => {
    if (!title.trim()) {
      Alert.alert('Error', 'Please enter a task title');
      return;
    }

    const cleanDate = normalizeDate(dueDate);

    if (!isValidDate(cleanDate)) {
      Alert.alert(
        'Invalid Date',
        'Please enter a valid date in YYYY-MM-DD format.'
      );
      return;
    }

    const taskData = {
      title: title.trim(),
      description: description.trim(),
      priority,
      category,
      dueDate: cleanDate,
      codeSnippet: codeSnippet.trim(),
      codeLanguage,
    };

    try {
      const isEditing = Boolean(editingId);

      const response = await fetch(
        isEditing ? `${API_URL}/${editingId}` : API_URL,
        {
          method: isEditing ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(
            isEditing ? taskData : { ...taskData, completed: false }
          ),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Unable to save task');
      }

      const savedTask = {
        ...data.task,
        id: String(data.task._id),
        dueDate: normalizeDate(data.task.dueDate),
        codeSnippet: data.task.codeSnippet || '',
        codeLanguage: data.task.codeLanguage || 'javascript',
      };

      if (isEditing) {
        setTasks(previous =>
          previous.map(task =>
            task.id === editingId ? savedTask : task
          )
        );
      } else {
        setTasks(previous => [savedTask, ...previous]);
      }

      closeModal();
    } catch (error) {
      console.log('Error saving task:', error);
      Alert.alert('Save Error', error.message || 'Unable to save task.');
    }
  };

  // ADD TASK
  const addTask = () => {
    resetForm();
    setModalVisible(true);
  };

  // EDIT TASK
  const editTask = task => {
    setEditingId(task.id);
    setTitle(task.title || '');
    setDescription(task.description || '');
    setPriority(task.priority || 'Medium');
    setCategory(task.category || 'Personal');
    setDueDate(normalizeDate(task.dueDate));
    setCodeSnippet(task.codeSnippet || '');
    setCodeLanguage(task.codeLanguage || 'javascript');
    setModalVisible(true);
  };

  // DELETE TASK
  const deleteTask = id => {
    Alert.alert(
      'Delete Task',
      'Are you sure you want to delete this task?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await fetch(`${API_URL}/${id}`, {
                method: 'DELETE',
              });

              const data = await response.json();

              if (!response.ok) {
                throw new Error(data.message || 'Unable to delete task');
              }

              setTasks(previous =>
                previous.filter(task => task.id !== id)
              );
            } catch (error) {
              console.log('Error deleting task:', error);
              Alert.alert(
                'Delete Error',
                error.message || 'Unable to delete task.'
              );
            }
          },
        },
      ]
    );
  };

  // COMPLETE / PENDING
  const toggleTask = async id => {
    const selectedTask = tasks.find(task => task.id === id);

    if (!selectedTask) return;

    try {
      const response = await fetch(`${API_URL}/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          completed: !selectedTask.completed,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Unable to update task status');
      }

      const updatedTask = {
        ...data.task,
        id: String(data.task._id),
        dueDate: normalizeDate(data.task.dueDate),
        codeSnippet: data.task.codeSnippet || '',
        codeLanguage: data.task.codeLanguage || 'javascript',
      };

      setTasks(previous =>
        previous.map(task =>
          task.id === id ? updatedTask : task
        )
      );
    } catch (error) {
      console.log('Error updating task status:', error);
      Alert.alert(
        'Update Error',
        error.message || 'Unable to update task status.'
      );
    }
  };

  // DASHBOARD STATISTICS
  const totalCount = tasks.length;

  const completedCount = tasks.filter(
    task => task.completed
  ).length;

  const pendingCount = totalCount - completedCount;

  const completionPercentage =
    totalCount === 0
      ? 0
      : Math.round((completedCount / totalCount) * 100);

  const highCount = tasks.filter(
    task => task.priority === 'High' && !task.completed
  ).length;

  const mediumCount = tasks.filter(
    task => task.priority === 'Medium' && !task.completed
  ).length;

  const lowCount = tasks.filter(
    task => task.priority === 'Low' && !task.completed
  ).length;

  const today = getToday();

  const todayCount = tasks.filter(
    task => !task.completed && normalizeDate(task.dueDate) === today
  ).length;

  const overdueCount = tasks.filter(
    task =>
      !task.completed &&
      task.dueDate &&
      normalizeDate(task.dueDate) < today
  ).length;

  // SEARCH, FILTER AND SORT
  const filteredTasks = tasks
    .filter(task => {
      const query = searchQuery.trim().toLowerCase();

      const matchesSearch =
        (task.title || '').toLowerCase().includes(query) ||
        (task.description || '').toLowerCase().includes(query) ||
        (task.category || '').toLowerCase().includes(query) ||
        (task.priority || '').toLowerCase().includes(query) ||
        (task.codeSnippet || '').toLowerCase().includes(query) ||
        (task.codeLanguage || '').toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === 'All' ||
        (statusFilter === 'Pending' && !task.completed) ||
        (statusFilter === 'Completed' && task.completed);

      const matchesPriority =
        priorityFilter === 'All' ||
        task.priority === priorityFilter;

      return matchesSearch && matchesStatus && matchesPriority;
    })
    .sort((a, b) => {
      if (sortBy === 'Newest') {
        return (
          new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime()
        );
      }

      if (sortBy === 'Oldest') {
        return (
          new Date(a.createdAt || 0).getTime() -
          new Date(b.createdAt || 0).getTime()
        );
      }

      if (sortBy === 'Due Date') {
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;

        return normalizeDate(a.dueDate).localeCompare(
          normalizeDate(b.dueDate)
        );
      }

      if (sortBy === 'Priority') {
        const priorityOrder = {
          High: 1,
          Medium: 2,
          Low: 3,
        };

        return (
          (priorityOrder[a.priority] || 4) -
          (priorityOrder[b.priority] || 4)
        );
      }

      return 0;
    });

  // TASK CARD
  const renderTask = ({ item }) => {
    const isOverdue =
      !item.completed &&
      item.dueDate &&
      normalizeDate(item.dueDate) < today;

    return (
      <View style={styles.taskCard}>
        <View style={styles.taskTop}>
          <TouchableOpacity
            style={[
              styles.checkBox,
              item.completed && styles.checkedBox,
            ]}
            onPress={() => toggleTask(item.id)}
          >
            {item.completed && (
              <Text style={styles.checkMark}>✓</Text>
            )}
          </TouchableOpacity>

          <View style={styles.taskInfo}>
            <Text
              style={[
                styles.taskTitle,
                item.completed && styles.completedText,
              ]}
            >
              {item.title}
            </Text>

            <Text style={styles.taskDescription}>
              {item.description || 'No description'}
            </Text>
          </View>
        </View>

        <View style={styles.taskBottom}>
          <Text
            style={[
              styles.priority,
              item.priority === 'High' && styles.highPriority,
              item.priority === 'Medium' && styles.mediumPriority,
              item.priority === 'Low' && styles.lowPriority,
            ]}
          >
            {item.priority} Priority
          </Text>

          <View style={styles.actions}>
            <TouchableOpacity onPress={() => editTask(item)}>
              <Text style={styles.editButton}>Edit</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => deleteTask(item.id)}>
              <Text style={styles.deleteButton}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.taskMeta}>
          <Text style={styles.categoryText}>
            {item.category || 'Personal'}
          </Text>

          {item.dueDate ? (
            <Text
              style={[
                styles.dueDateText,
                isOverdue && styles.overdueText,
              ]}
            >
              {isOverdue ? 'Overdue: ' : 'Due: '}
              {normalizeDate(item.dueDate)}
            </Text>
          ) : null}
        </View>

        {item.codeSnippet ? (
          <View style={styles.codeCard}>
            <View style={styles.codeHeader}>
              <Text style={styles.codeLanguage}>
                {item.codeLanguage || 'javascript'}
              </Text>
              <Text style={styles.codeLabel}>CODE</Text>
            </View>

            <Text style={styles.codeText}>
              {item.codeSnippet}
            </Text>
          </View>
        ) : null}

        <Text style={styles.status}>
          {item.completed ? 'Completed' : 'Pending'}
        </Text>
      </View>
    );
  };

  // LOADING
  if (isLoading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <StatusBar
          barStyle={isDarkMode ? 'light-content' : 'dark-content'}
          backgroundColor={colors.background}
        />

        <ActivityIndicator size="large" color={colors.accent} />

        <Text style={styles.loadingText}>
          Loading your tasks...
        </Text>
      </SafeAreaView>
    );
  }

  // MAIN SCREEN
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        barStyle={isDarkMode ? 'light-content' : 'dark-content'}
        backgroundColor={colors.background}
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 50 }}
        showsVerticalScrollIndicator={true}
        keyboardShouldPersistTaps="handled"
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View>
            <Text style={styles.logo}>TaskFlow</Text>
            <Text style={styles.subtitle}>
              Manage your daily tasks
            </Text>
          </View>

          <TouchableOpacity
            style={styles.themeButton}
            onPress={toggleTheme}
          >
            <Text style={styles.themeButtonText}>
              {isDarkMode ? '☀ Light' : '☾ Dark'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* SEARCH */}
        <View style={styles.searchContainer}>
          <Text style={styles.searchIcon}>⌕</Text>

          <TextInput
            style={styles.searchInput}
            placeholder="Search tasks and code..."
            placeholderTextColor={colors.secondaryText}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />
        </View>

        {/* DASHBOARD */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{totalCount}</Text>
            <Text style={styles.statLabel}>Total Tasks</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{pendingCount}</Text>
            <Text style={styles.statLabel}>Pending</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{completedCount}</Text>
            <Text style={styles.statLabel}>Completed</Text>
          </View>
        </View>

        {/* PROGRESS */}
        <View style={styles.progressCard}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressTitle}>
              Overall Progress
            </Text>

            <Text style={styles.progressPercentage}>
              {completionPercentage}%
            </Text>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${completionPercentage}%` },
              ]}
            />
          </View>

          <Text style={styles.progressSubtitle}>
            {completedCount} out of {totalCount} tasks completed
          </Text>
        </View>

        {/* PRIORITY STATISTICS */}
        <View style={styles.priorityStatsContainer}>
          <View style={styles.priorityStatCard}>
            <View style={[styles.priorityDot, { backgroundColor: '#E34C4C' }]} />
            <Text style={styles.priorityStatNumber}>{highCount}</Text>
            <Text style={styles.priorityStatLabel}>High</Text>
          </View>

          <View style={styles.priorityStatCard}>
            <View style={[styles.priorityDot, { backgroundColor: '#E69A24' }]} />
            <Text style={styles.priorityStatNumber}>{mediumCount}</Text>
            <Text style={styles.priorityStatLabel}>Medium</Text>
          </View>

          <View style={styles.priorityStatCard}>
            <View style={[styles.priorityDot, { backgroundColor: '#329B70' }]} />
            <Text style={styles.priorityStatNumber}>{lowCount}</Text>
            <Text style={styles.priorityStatLabel}>Low</Text>
          </View>
        </View>

        {/* DEADLINE STATISTICS */}
        <View style={styles.deadlineContainer}>
          <View style={styles.deadlineCard}>
            <Text style={styles.deadlineNumber}>{todayCount}</Text>
            <Text style={styles.deadlineLabel}>Due Today</Text>
          </View>

          <View style={styles.deadlineCard}>
            <Text style={[styles.deadlineNumber, styles.overdueText]}>
              {overdueCount}
            </Text>
            <Text style={styles.deadlineLabel}>Overdue</Text>
          </View>
        </View>

        {/* TASK HEADER */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>My Tasks</Text>

          <TouchableOpacity
            style={styles.addButton}
            onPress={addTask}
          >
            <Text style={styles.addButtonText}>+ Add Task</Text>
          </TouchableOpacity>
        </View>

        {/* STATUS FILTER */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filterContent}
        >
          {['All', 'Pending', 'Completed'].map(item => (
            <TouchableOpacity
              key={item}
              style={[
                styles.filterButton,
                statusFilter === item && styles.activeFilterButton,
              ]}
              onPress={() => setStatusFilter(item)}
            >
              <Text
                style={[
                  styles.filterButtonText,
                  statusFilter === item && styles.activeFilterText,
                ]}
              >
                {item}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* PRIORITY FILTER */}
        <View style={styles.filterSection}>
          <Text style={styles.filterLabel}>Priority:</Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {['All', 'High', 'Medium', 'Low'].map(item => (
              <TouchableOpacity
                key={item}
                style={[
                  styles.smallFilterButton,
                  priorityFilter === item && styles.activeSmallFilter,
                ]}
                onPress={() => setPriorityFilter(item)}
              >
                <Text
                  style={[
                    styles.smallFilterText,
                    priorityFilter === item && styles.activeSmallFilterText,
                  ]}
                >
                  {item}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* SORT */}
        <View style={styles.sortContainer}>
          <Text style={styles.filterLabel}>Sort by:</Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {['Newest', 'Oldest', 'Due Date', 'Priority'].map(item => (
              <TouchableOpacity
                key={item}
                style={[
                  styles.sortButton,
                  sortBy === item && styles.activeSortButton,
                ]}
                onPress={() => setSortBy(item)}
              >
                <Text
                  style={[
                    styles.sortButtonText,
                    sortBy === item && styles.activeSortText,
                  ]}
                >
                  {item}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* TASK LIST */}
        <FlatList
          data={filteredTasks}
          renderItem={renderTask}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          scrollEnabled={false}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              No tasks found. Try changing your filters or add a new task!
            </Text>
          }
        />
      </ScrollView>

      {/* ADD / EDIT MODAL */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={closeModal}
      >
        <View style={styles.modalBackground}>
          <View style={styles.modalContent}>
            <ScrollView
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.modalTitle}>
                {editingId ? 'Edit Task' : 'Create New Task'}
              </Text>

              {/* TITLE */}
              <Text style={styles.inputLabel}>Task Title</Text>

              <TextInput
                style={styles.input}
                placeholder="Enter task title"
                placeholderTextColor={colors.secondaryText}
                value={title}
                onChangeText={setTitle}
              />

              {/* DESCRIPTION */}
              <Text style={styles.inputLabel}>Description</Text>

              <TextInput
                style={[styles.input, styles.descriptionInput]}
                placeholder="Enter task description"
                placeholderTextColor={colors.secondaryText}
                value={description}
                onChangeText={setDescription}
                multiline
              />

              {/* PRIORITY */}
              <Text style={styles.inputLabel}>Priority</Text>

              <View style={styles.optionsContainer}>
                {['Low', 'Medium', 'High'].map(level => (
                  <TouchableOpacity
                    key={level}
                    style={[
                      styles.optionButton,
                      priority === level && styles.selectedOption,
                    ]}
                    onPress={() => setPriority(level)}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        priority === level && styles.selectedOptionText,
                      ]}
                    >
                      {level}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* CATEGORY */}
              <Text style={styles.inputLabel}>Category</Text>

              <View style={styles.optionsContainer}>
                {['Work', 'Personal', 'Study', 'Other'].map(item => (
                  <TouchableOpacity
                    key={item}
                    style={[
                      styles.optionButton,
                      category === item && styles.selectedOption,
                    ]}
                    onPress={() => setCategory(item)}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        category === item && styles.selectedOptionText,
                      ]}
                    >
                      {item}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* DATE */}
              <Text style={styles.inputLabel}>Due Date</Text>

              <TextInput
                style={styles.input}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#999"
                value={dueDate}
                onChangeText={text => {
                  let numbers = text.replace(/[^0-9]/g, '').slice(0, 8);

                  if (numbers.length > 4) {
                    numbers =
                      numbers.slice(0, 4) + '-' + numbers.slice(4);
                  }

                  if (numbers.length > 7) {
                    numbers =
                      numbers.slice(0, 7) + '-' + numbers.slice(7);
                  }

                  setDueDate(numbers);
                }}
                keyboardType="number-pad"
                maxLength={10}
              />

              <Text style={styles.helperText}>
                Enter only the date. Time is not stored.
              </Text>

              {/* CODE SECTION */}
              <View style={styles.codeSectionHeader}>
                <Text style={styles.inputLabel}>Code Snippet</Text>
                <Text style={styles.optionalText}>Optional</Text>
              </View>

              <Text style={styles.helperText}>
                Save useful code directly inside this task.
              </Text>

              {/* PROGRAMMING LANGUAGE */}
              <Text style={styles.inputLabel}>Programming Language</Text>

              <View style={styles.languageContainer}>
                {languages.map(language => (
                  <TouchableOpacity
                    key={language}
                    style={[
                      styles.languageButton,
                      codeLanguage === language && styles.selectedOption,
                    ]}
                    onPress={() => setCodeLanguage(language)}
                  >
                    <Text
                      style={[
                        styles.languageText,
                        codeLanguage === language && styles.selectedOptionText,
                      ]}
                    >
                      {language === 'cpp' ? 'C++' : language.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* CODE INPUT */}
              <TextInput
                style={styles.codeInput}
                placeholder="Write or paste your code here..."
                placeholderTextColor={colors.secondaryText}
                value={codeSnippet}
                onChangeText={setCodeSnippet}
                multiline
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                textAlignVertical="top"
              />

              {/* SAVE */}
              <TouchableOpacity
                style={styles.saveButton}
                onPress={saveTask}
              >
                <Text style={styles.saveButtonText}>
                  {editingId ? 'Update Task' : 'Save Task'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cancelButton}
                onPress={closeModal}
              >
                <Text style={styles.cancelButtonText}>
                  Cancel
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// DYNAMIC THEME STYLES
const createStyles = colors =>
  StyleSheet.create({
    loadingContainer: {
      flex: 1,
      backgroundColor: colors.background,
      justifyContent: 'center',
      alignItems: 'center',
    },

    loadingText: {
      color: colors.secondaryText,
      marginTop: 12,
    },

    container: {
      flex: 1,
      backgroundColor: colors.background,
      paddingTop: 35,
    },

    header: {
      paddingHorizontal: 22,
      paddingVertical: 15,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },

    logo: {
      fontSize: 30,
      fontWeight: 'bold',
      color: colors.accent,
    },

    subtitle: {
      fontSize: 14,
      color: colors.secondaryText,
      marginTop: 5,
    },

    themeButton: {
      backgroundColor: colors.secondaryCard,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },

    themeButtonText: {
      color: colors.accent,
      fontWeight: 'bold',
      fontSize: 13,
    },

    searchContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      marginHorizontal: 20,
      marginTop: 5,
      marginBottom: 15,
      paddingHorizontal: 15,
      height: 50,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.border,
    },

    searchIcon: {
      fontSize: 24,
      color: colors.secondaryText,
      marginRight: 10,
    },

    searchInput: {
      flex: 1,
      fontSize: 14,
      color: colors.text,
      paddingVertical: 10,
    },

    statsContainer: {
      flexDirection: 'row',
      paddingHorizontal: 15,
      gap: 10,
    },

    statCard: {
      flex: 1,
      backgroundColor: colors.card,
      padding: 12,
      borderRadius: 14,
      alignItems: 'center',
    },

    statNumber: {
      fontSize: 23,
      fontWeight: 'bold',
      color: colors.accent,
    },

    statLabel: {
      fontSize: 11,
      color: colors.secondaryText,
      marginTop: 5,
    },

    progressCard: {
      backgroundColor: colors.card,
      marginHorizontal: 16,
      marginTop: 13,
      padding: 15,
      borderRadius: 14,
    },

    progressHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },

    progressTitle: {
      fontSize: 14,
      fontWeight: 'bold',
      color: colors.text,
    },

    progressPercentage: {
      fontSize: 18,
      fontWeight: 'bold',
      color: colors.accent,
    },

    progressTrack: {
      height: 9,
      backgroundColor: colors.border,
      borderRadius: 10,
      marginTop: 12,
      overflow: 'hidden',
    },

    progressFill: {
      height: '100%',
      backgroundColor: colors.accent,
      borderRadius: 10,
    },

    progressSubtitle: {
      fontSize: 11,
      color: colors.secondaryText,
      marginTop: 9,
    },

    priorityStatsContainer: {
      flexDirection: 'row',
      marginHorizontal: 16,
      marginTop: 12,
      gap: 9,
    },

    priorityStatCard: {
      flex: 1,
      backgroundColor: colors.card,
      borderRadius: 12,
      paddingVertical: 12,
      alignItems: 'center',
    },

    priorityDot: {
      width: 8,
      height: 8,
      borderRadius: 5,
      marginBottom: 5,
    },

    priorityStatNumber: {
      fontSize: 18,
      fontWeight: 'bold',
      color: colors.text,
    },

    priorityStatLabel: {
      fontSize: 11,
      color: colors.secondaryText,
      marginTop: 3,
    },

    deadlineContainer: {
      flexDirection: 'row',
      marginHorizontal: 16,
      marginTop: 10,
      gap: 10,
    },

    deadlineCard: {
      flex: 1,
      backgroundColor: colors.card,
      padding: 11,
      borderRadius: 12,
      alignItems: 'center',
    },

    deadlineNumber: {
      fontSize: 20,
      fontWeight: 'bold',
      color: colors.accent,
    },

    deadlineLabel: {
      fontSize: 11,
      color: colors.secondaryText,
      marginTop: 3,
    },

    overdueText: {
      color: colors.danger,
    },

    sectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 20,
      marginTop: 20,
      marginBottom: 12,
    },

    sectionTitle: {
      fontSize: 21,
      fontWeight: 'bold',
      color: colors.text,
    },

    addButton: {
      backgroundColor: colors.accent,
      paddingHorizontal: 16,
      paddingVertical: 11,
      borderRadius: 10,
    },

    addButtonText: {
      color: colors.white,
      fontWeight: 'bold',
    },

    filterScroll: {
      maxHeight: 43,
      flexGrow: 0,
    },

    filterContent: {
      paddingHorizontal: 16,
      gap: 9,
      alignItems: 'center',
    },

    filterButton: {
      paddingHorizontal: 17,
      paddingVertical: 9,
      borderRadius: 20,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },

    activeFilterButton: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },

    filterButtonText: {
      color: colors.secondaryText,
      fontSize: 12,
      fontWeight: '600',
    },

    activeFilterText: {
      color: colors.white,
    },

    filterSection: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      marginTop: 12,
      gap: 8,
    },

    filterLabel: {
      fontSize: 12,
      fontWeight: 'bold',
      color: colors.secondaryText,
    },

    smallFilterButton: {
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: 8,
      backgroundColor: colors.card,
      marginRight: 7,
      borderWidth: 1,
      borderColor: colors.border,
    },

    activeSmallFilter: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },

    smallFilterText: {
      fontSize: 11,
      color: colors.secondaryText,
    },

    activeSmallFilterText: {
      color: colors.white,
      fontWeight: 'bold',
    },

    sortContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      marginTop: 10,
      marginBottom: 10,
      gap: 8,
    },

    sortButton: {
      backgroundColor: colors.card,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 7,
      marginRight: 7,
      borderWidth: 1,
      borderColor: colors.border,
    },

    activeSortButton: {
      backgroundColor: colors.accentLight,
      borderColor: colors.accent,
    },

    sortButtonText: {
      fontSize: 10,
      color: colors.secondaryText,
    },

    activeSortText: {
      color: colors.accent,
      fontWeight: 'bold',
    },

    list: {
      paddingHorizontal: 16,
      paddingBottom: 30,
      flexGrow: 1,
    },

    taskCard: {
      backgroundColor: colors.card,
      padding: 16,
      borderRadius: 14,
      marginBottom: 13,
      borderWidth: 1,
      borderColor: colors.border,
    },

    taskTop: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    checkBox: {
      width: 23,
      height: 23,
      borderWidth: 2,
      borderColor: colors.accent,
      borderRadius: 7,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },

    checkedBox: {
      backgroundColor: colors.accent,
    },

    checkMark: {
      color: colors.white,
      fontWeight: 'bold',
    },

    taskInfo: {
      flex: 1,
    },

    taskTitle: {
      fontSize: 16,
      fontWeight: 'bold',
      color: colors.text,
    },

    taskDescription: {
      fontSize: 12,
      color: colors.secondaryText,
      marginTop: 5,
    },

    completedText: {
      textDecorationLine: 'line-through',
      color: colors.secondaryText,
    },

    taskBottom: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 16,
    },

    priority: {
      fontSize: 12,
      color: colors.accent,
      fontWeight: '600',
    },

    highPriority: {
      color: '#E34C4C',
    },

    mediumPriority: {
      color: '#D58A19',
    },

    lowPriority: {
      color: '#329B70',
    },

    actions: {
      flexDirection: 'row',
      gap: 18,
    },

    editButton: {
      color: '#3975D7',
      fontWeight: 'bold',
    },

    deleteButton: {
      color: colors.danger,
      fontWeight: 'bold',
    },

    status: {
      fontSize: 11,
      color: colors.secondaryText,
      marginTop: 9,
    },

    taskMeta: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 12,
      marginTop: 10,
    },

    categoryText: {
      fontSize: 11,
      color: colors.accent,
      backgroundColor: colors.accentLight,
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: 8,
      overflow: 'hidden',
    },

    dueDateText: {
      fontSize: 11,
      color: colors.secondaryText,
    },

    emptyText: {
      textAlign: 'center',
      color: colors.secondaryText,
      marginTop: 40,
      paddingHorizontal: 20,
    },

    codeCard: {
      backgroundColor: isDarkCode(colors) ? '#17151F' : '#F4F2FA',
      padding: 12,
      borderRadius: 10,
      marginTop: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },

    codeHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 9,
    },

    codeLanguage: {
      color: colors.accent,
      fontSize: 11,
      fontWeight: 'bold',
    },

    codeLabel: {
      color: colors.secondaryText,
      fontSize: 10,
      fontWeight: 'bold',
    },

    codeText: {
      color: colors.text,
      fontSize: 12,
      lineHeight: 19,
      fontFamily: 'monospace',
    },

    modalBackground: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: 'center',
      padding: 20,
    },

    modalContent: {
      backgroundColor: colors.card,
      padding: 22,
      borderRadius: 18,
      maxHeight: '90%',
    },

    modalTitle: {
      fontSize: 23,
      fontWeight: 'bold',
      marginBottom: 22,
      color: colors.text,
    },

    inputLabel: {
      fontSize: 14,
      fontWeight: 'bold',
      marginBottom: 8,
      color: colors.text,
    },

    input: {
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.input,
      borderRadius: 10,
      padding: 13,
      marginBottom: 18,
      fontSize: 14,
      color: colors.text,
    },

    descriptionInput: {
      height: 85,
      textAlignVertical: 'top',
    },

    optionsContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      marginBottom: 22,
    },

    optionButton: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 9,
      padding: 12,
      flex: 1,
      minWidth: 60,
      alignItems: 'center',
    },

    selectedOption: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },

    optionText: {
      color: colors.secondaryText,
    },

    selectedOptionText: {
      color: colors.white,
      fontWeight: 'bold',
    },

    helperText: {
      fontSize: 11,
      color: colors.secondaryText,
      marginTop: -12,
      marginBottom: 16,
    },

    codeSectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 8,
    },

    optionalText: {
      fontSize: 11,
      color: colors.secondaryText,
      marginBottom: 8,
    },

    languageContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 14,
    },

    languageButton: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 8,
      paddingHorizontal: 11,
      paddingVertical: 9,
    },

    languageText: {
      color: colors.secondaryText,
      fontSize: 11,
      fontWeight: '600',
    },

    codeInput: {
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: isDarkCode(colors) ? '#17151F' : '#F4F2FA',
      borderRadius: 10,
      padding: 13,
      marginBottom: 20,
      minHeight: 150,
      fontSize: 12,
      lineHeight: 19,
      color: colors.text,
      fontFamily: 'monospace',
    },

    saveButton: {
      backgroundColor: colors.accent,
      padding: 15,
      borderRadius: 10,
      alignItems: 'center',
    },

    saveButtonText: {
      color: colors.white,
      fontWeight: 'bold',
      fontSize: 15,
    },

    cancelButton: {
      padding: 14,
      alignItems: 'center',
    },

    cancelButtonText: {
      color: colors.secondaryText,
    },
  });

function isDarkCode(colors) {
  return colors.background === '#15141B';
}